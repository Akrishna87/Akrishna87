package io.github.akrishna87.pakkam

import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.PDPage
import io.github.akrishna87.pakkam.pdf.PdfEditor
import com.tom_roush.pdfbox.pdmodel.encryption.AccessPermission
import com.tom_roush.pdfbox.pdmodel.encryption.StandardProtectionPolicy
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

class EncryptionTest {
    /** Saving a change to a protected PDF must not weaken its AES-256 lock. */
    @Test
    fun savingKeepsAes256() {
        val locked = File.createTempFile("locked", ".pdf")
        val edited = File.createTempFile("edited", ".pdf")
        try {
            PDDocument().use { doc ->
                doc.addPage(PDPage())
                doc.protect(StandardProtectionPolicy("owner", "open", AccessPermission()).apply { encryptionKeyLength = 256 })
                doc.save(locked)
            }
            PdfEditor.load(locked, "open").use { PdfEditor.save(it, "open", edited) }
            PdfEditor.load(edited, "open").use {
                assertEquals(256, it.encryption.length)
                assertEquals(5, it.encryption.version)
            }
        } finally {
            locked.delete()
            edited.delete()
        }
    }
}
