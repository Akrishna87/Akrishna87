package io.github.akrishna87.pakkam

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import io.github.akrishna87.pakkam.data.EditJson
import io.github.akrishna87.pakkam.data.Files
import io.github.akrishna87.pakkam.ui.AppViewModel
import io.github.akrishna87.pakkam.ui.PakkamRoot
import io.github.akrishna87.pakkam.ui.PakkamTheme

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            PakkamTheme { PakkamRoot(vm) }
        }
        // Not when relaunched from the recent-apps list: that brings back the old "open this"
        // request, whose permission to read the file has long run out.
        if (savedInstanceState == null && (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) handle(intent)
        // Working copies left by a closed or killed app; not those of a document that is still open.
        val open = vm.session
        Files.cleanWork(this, setOfNotNull(open?.workFile) + open?.let { EditJson.images(it.history()) }.orEmpty())
    }

    override fun onStop() {
        super.onStop()
        // Android may end the app while it's in the background: keep what's needed to come back.
        if (!isChangingConfigurations) vm.snapshot()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    /** "Open with Pakkam" and "Share to Pakkam" from other apps. */
    private fun handle(intent: Intent?) {
        val uri: Uri? = when (intent?.action) {
            Intent.ACTION_VIEW -> intent.data
            Intent.ACTION_SEND -> if (Build.VERSION.SDK_INT >= 33) {
                intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(Intent.EXTRA_STREAM)
            }
            else -> null
        }
        // No other app has business pointing at this app's private files.
        if (uri != null && !Files.isPrivate(this, uri)) vm.open(uri, shared = true)
    }
}
