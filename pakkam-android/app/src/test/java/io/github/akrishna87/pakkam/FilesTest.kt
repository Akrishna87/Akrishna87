package io.github.akrishna87.pakkam

import io.github.akrishna87.pakkam.data.Files
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class FilesTest {
    @Test
    fun safeNameKeepsOrdinaryNames() {
        assertEquals("Report 1.2.pdf", Files.safeName("Report 1.2.pdf"))
        assertEquals("a_b_c.pdf", Files.safeName("a/b:c.pdf"))
        assertEquals("Document.pdf", Files.safeName(""))
        assertEquals("No extension", Files.safeName("No extension"))
    }

    @Test
    fun safeNameFitsAFileNameAndKeepsTheExtension() {
        for (name in listOf("அ".repeat(150) + ".pdf", "x".repeat(300) + ".pdf", "😀".repeat(100) + ".pdf")) {
            val safe = Files.safeName(name)
            assertTrue(safe.endsWith(".pdf"))
            // Room left for " (12)" and for the ".….saving" file written beside it.
            assertTrue("${safe.toByteArray().size}", safe.toByteArray().size <= 230)
        }
    }
}
