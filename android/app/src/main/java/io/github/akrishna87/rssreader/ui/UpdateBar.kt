package io.github.akrishna87.rssreader.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import io.github.akrishna87.rssreader.data.AppUpdate

/** Download the new APK with the browser; Android then offers to install it. */
fun openUpdate(context: Context, update: AppUpdate) {
    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(update.apkUrl))) }
}

/** "A new version is ready" strip at the bottom of the article list. */
@Composable
fun UpdateBar(update: AppUpdate) {
    val apple = LocalApple.current
    val context = LocalContext.current
    Column(Modifier.fillMaxWidth().background(apple.cell).navigationBarsPadding()) {
        Hairline()
        Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 8.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Vellum ${update.versionName} is ready", style = AppleType.subheadline, color = apple.label, modifier = Modifier.weight(1f))
            BarText("Update", bold = true) { openUpdate(context, update) }
        }
    }
}
