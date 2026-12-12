package io.github.akrishna87.saveit

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.core.content.ContextCompat
import io.github.akrishna87.saveit.ui.SaveItApp
import io.github.akrishna87.saveit.ui.SaveItTheme

class MainActivity : ComponentActivity() {

    private val model: SaveItViewModel by viewModels()

    /** A save that waits on the permission prompt. */
    private var pendingSave: Triple<String, Format, Quality>? = null

    private val askPermissions = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        val save = pendingSave ?: return@registerForActivityResult
        pendingSave = null
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && !granted(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
            Toast.makeText(this, "SaveIt needs storage access to save songs in your Music folder.", Toast.LENGTH_LONG).show()
            return@registerForActivityResult
        }
        // Without the notification permission the download still runs; it just isn't shown.
        DownloadService.add(this, save.first, save.second, save.third)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // The app is dark, so keep the status and navigation bar icons light.
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) handleShare(intent)
        setContent {
            SaveItTheme {
                SaveItApp(model, onSave = ::save)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleShare(intent)
    }

    override fun onStart() {
        super.onStart()
        model.player.connect(this)
    }

    override fun onStop() {
        model.player.disconnect()
        super.onStop()
    }

    /** A link shared from YouTube, Instagram, Facebook… (or opened with SaveIt) starts saving straight away. */
    private fun handleShare(intent: Intent?) {
        // Reopening SaveIt from Recents after Android closed it hands back the old share: it was saved already.
        if (intent == null || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
        val text = when (intent.action) {
            Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT) ?: intent.getStringExtra(Intent.EXTRA_SUBJECT)
            Intent.ACTION_VIEW -> intent.dataString
            else -> null
        } ?: return
        val url = Links.find(text)
        if (url == null) {
            Toast.makeText(this, "There's no link in what was shared.", Toast.LENGTH_LONG).show()
            return
        }
        model.shared()
        save(url, model.format.value, model.quality.value)
    }

    private fun save(url: String, format: Format, quality: Quality) {
        val needed = buildList {
            val notifications = Manifest.permission.POST_NOTIFICATIONS
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !granted(notifications) && model.firstAsk(notifications)) add(notifications)
            val storage = Manifest.permission.WRITE_EXTERNAL_STORAGE
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && !granted(storage)) add(storage)
        }
        if (needed.isEmpty()) {
            DownloadService.add(this, url, format, quality)
            return
        }
        pendingSave = Triple(url, format, quality)
        askPermissions.launch(needed.toTypedArray())
    }

    private fun granted(permission: String) =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED
}
