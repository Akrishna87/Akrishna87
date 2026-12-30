package io.github.akrishna87.rssreader.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class DataTest {
    @get:Rule val tmp = TemporaryFolder()

    private fun item(n: Int, content: String = "") = ParsedItem("guid$n", "Title $n", "https://e.com/$n", 1000L + n, "", content, null)

    @Test fun impossibleCharacterCodesAreLeftAsTheyAre() {
        assertEquals("a &#99999999; b", htmlToText("a &#99999999; b"))
        assertEquals("A😀", decodeEntities("&#65;&#x1F600;"))
    }

    @Test fun oneBadArticleDoesNotStopTheBackgroundRefresh() {
        val feeds = listOf(Feed("a", "https://a", "A"), Feed("b", "https://b", "B"))
        val out = Refresher.apply(
            Snapshot(feeds = feeds),
            mapOf(
                "a" to Result.success(ParsedFeed("A", "", listOf(item(1, "x &#x7FFFFFFF; y")))),
                "b" to Result.success(ParsedFeed("B", "", listOf(item(2)))),
            ),
            now = 5000,
        )
        assertEquals(2, out.snapshot.articles.size)
    }

    @Test fun linksWithUnusualCharactersStillResolve() {
        assertEquals("https://e.com/a?x=1|2", resolveUrl("https://e.com/", "https://e.com/a?x=1|2"))
        assertEquals("https://e.com/p?x=1|2", resolveUrl("https://e.com/dir", "/p?x=1|2"))
        assertNull(resolveUrl("https://e.com/", "javascript:alert(1|2)"))
        assertNull(resolveUrl("https://e.com/", "file:///sdcard/a|b"))
    }

    @Test fun atomSourceDoesNotReplaceTheEntry() {
        fun entry(n: Int) = "<entry><id>e$n</id><title>Post $n</title><link href=\"https://e.com/$n\"/><updated>2026-01-0${n}T00:00:00Z</updated>" +
            "<source><id>blog</id><title>The Blog</title><updated>2020-01-01T00:00:00Z</updated></source></entry>"
        val feed = FeedParser.parse("<feed xmlns=\"http://www.w3.org/2005/Atom\"><title>Planet</title>${entry(1)}${entry(2)}</feed>", "https://e.com/atom")
        assertEquals(listOf("Post 1", "Post 2"), feed.items.map { it.title })
        assertEquals(listOf("e1", "e2"), feed.items.map { it.guid })
    }

    @Test fun emptyContentKeepsTheDescription() {
        val feed = FeedParser.parse(
            "<rss xmlns:content=\"http://purl.org/rss/1.0/modules/content/\"><channel><title>T</title><item><title>I</title>" +
                "<description>Hello</description><content:encoded></content:encoded></item></channel></rss>",
            "https://e.com/rss",
        )
        assertEquals("Hello", feed.items[0].contentHtml)
    }

    @Test fun readArticlesInALongFeedDoNotComeBackUnread() {
        val parsed = ParsedFeed("F", "", (1..10).map { item(it) })
        val read = mergeArticles(emptyList(), "f", parsed, 1, maxPerFeed = 3).first.map { it.copy(read = true) }
        val (again, added) = mergeArticles(read, "f", parsed, 2, maxPerFeed = 3)
        val (third, addedAgain) = mergeArticles(again, "f", parsed, 3, maxPerFeed = 3)
        assertEquals(0, added + addedAgain)
        assertTrue(third.all { it.read })
        // Once the site stops listing them, old read articles are still cleaned up.
        assertEquals(3, mergeArticles(third, "f", ParsedFeed("F", "", listOf(item(10))), 4, maxPerFeed = 3).first.size)
    }

    @Test fun onlyUnsavedArticlesUnreadForSixtyDaysAreDropped() {
        val day = 86_400_000L
        val now = 1000 * day
        fun a(id: String, age: Int) = Article(id, "f", id, "", now - age * day, "", "", "", null)
        val old = listOf(
            a("new", 1), a("recent", 59), a("old", 61), a("starred", 90).copy(starred = true), a("board", 91).copy(boards = listOf("b")),
            a("noted", 92).copy(highlights = listOf(Highlight("x"))), a("other", 93).copy(feedId = "g"),
        )
        val empty = ParsedFeed("F", "", emptyList())
        assertEquals(old.map { it.id } - "old", mergeArticles(old, "f", empty, now, maxPerFeed = 1).first.map { it.id })
        // Within the newest [maxPerFeed], age doesn't matter.
        assertEquals(old.size, mergeArticles(old, "f", empty, now).first.size)
    }

    @Test fun dataFromEarlierVersionsLoadsAndSurvivesASave() {
        val file = File(tmp.root, "reader.json")
        file.writeText("""{"version":1,"feeds":[{"id":"f","url":"https://e.com/rss","title":"F"}],"articles":[{"id":"f-1","feedId":"f","title":"T","read":true,"starred":true}]}""")
        val store = Store(file)
        store.update { it }
        val s = store.load()
        assertEquals("F", s.feeds.single().title)
        assertTrue(s.articles.single().let { it.read && it.starred })
    }

    @Test fun fullTextExtractionDropsScripts() {
        val body = (1..5).joinToString("") { "<p>Paragraph $it, with enough words in it to look like a real article body to the extractor.</p>" }
        val html = Readability.extract("<html><body><article>$body<script>alert(1)</script><a href=\"/x\" onclick=\"y()\">more</a></article></body></html>", "https://e.com/a").orEmpty()
        assertTrue("Paragraph 5" in html && "https://e.com/x" in html)
        assertTrue("script" !in html && "onclick" !in html)
    }
}
