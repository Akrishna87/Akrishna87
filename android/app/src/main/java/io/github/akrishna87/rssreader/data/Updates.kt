package io.github.akrishna87.rssreader.data

import org.json.JSONObject

/** A newer build on GitHub. The app isn't on a store, so this is how it hears about updates. */
data class AppUpdate(val versionCode: Int, val versionName: String) {
    val apkUrl: String get() = "https://github.com/Akrishna87/Akrishna87/releases/download/rss-reader-v$versionName/rss-reader.apk"

    companion object {
        /** Published next to the APK by CI; "latest" only ever points at a build from main. */
        private const val URL = "https://github.com/Akrishna87/Akrishna87/releases/latest/download/version.json"

        /** The update to offer someone running [installed], or null if [json] isn't newer. */
        fun parse(json: String, installed: Int): AppUpdate? {
            val o = JSONObject(json)
            val code = o.optInt("versionCode")
            val name = o.optString("versionName")
            return if (code > installed && Regex("[0-9.]+").matches(name)) AppUpdate(code, name) else null
        }

        /** Blocking. Throws if the check couldn't be made. */
        fun check(installed: Int): AppUpdate? = parse(Net.fetch(URL), installed)
    }
}
