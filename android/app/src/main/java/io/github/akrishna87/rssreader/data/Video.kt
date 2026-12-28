package io.github.akrishna87.rssreader.data

import java.net.URI
import java.net.URLEncoder

/** Single videos saved for later belong to no subscription; they're filed under this pseudo-feed. */
const val SAVED_FEED_ID = "saved"

/** The video id when [url] points at one YouTube video (not a channel or playlist page), else null. */
fun youtubeVideoId(url: String): String? {
    val u = try { URI(url) } catch (e: Exception) { return null }
    val host = (u.host ?: return null).lowercase().removePrefix("www.").removePrefix("m.").removePrefix("music.")
    val path = u.path.orEmpty()
    val id = when (host) {
        "youtu.be" -> path.trim('/')
        "youtube.com" ->
            if (path == "/watch") Regex("(?:^|&)v=([^&]+)").find(u.rawQuery.orEmpty())?.groupValues?.get(1)
            else Regex("^/(?:shorts|live|embed)/([^/]+)").find(path)?.groupValues?.get(1)
        else -> null
    } ?: return null
    return id.takeIf { Regex("[\\w-]{11}").matches(it) }
}

fun watchUrl(videoId: String) = "https://www.youtube.com/watch?v=$videoId"

/** YouTube's free, key-less lookup for a video's title and channel. */
fun oembedUrl(videoId: String) = "https://www.youtube.com/oembed?format=json&url=" + URLEncoder.encode(watchUrl(videoId), "UTF-8")

/** A Read Later entry for one video. */
fun savedVideo(videoId: String, title: String, channel: String, now: Long): Article {
    val link = watchUrl(videoId)
    return Article(
        id = "$SAVED_FEED_ID-$videoId",
        feedId = SAVED_FEED_ID,
        title = title.ifBlank { "YouTube video" },
        link = link,
        date = now,
        author = channel,
        contentHtml = "<p><a href=\"$link\">Watch on YouTube</a></p>",
        snippet = channel,
        thumbnail = "https://i.ytimg.com/vi/$videoId/hqdefault.jpg",
        starred = true,
        mod = now,
    )
}
