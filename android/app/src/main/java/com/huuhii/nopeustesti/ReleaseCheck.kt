package com.huuhii.nopeustesti

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONException
import org.json.JSONObject

internal object ReleaseCheck {
    private val endpoint = Regex("https://script[.]google[.]com/macros/s/[A-Za-z0-9_-]+/exec")
    private val driveId = Regex("[A-Za-z0-9_-]{10,150}")

    data class Release(val code: Int, val fileId: String) {
        val download get() = "https://drive.google.com/file/d/$fileId/view"
    }

    fun valid(url: String) = endpoint.matches(url)

    fun parse(json: JSONObject): Release? {
        val code = json.optString("versionCode").toIntOrNull() ?: return null
        val id = json.optString("fileId")
        return if (code > 0 && driveId.matches(id)) Release(code, id) else null
    }

    fun latest(url: String): Release? {
        if (!valid(url)) return null
        return try {
            val connection = URL("$url?action=android").openConnection() as HttpURLConnection
            try {
                connection.connectTimeout = 4000
                connection.readTimeout = 4000
                // Apps Script serves JSON via a redirect to script.googleusercontent.com.
                connection.instanceFollowRedirects = true
                connection.useCaches = false
                if (connection.responseCode != 200) return null
                val body = connection.inputStream.bufferedReader().use { it.readText() }
                parse(JSONObject(body))
            } finally {
                connection.disconnect()
            }
        } catch (_: IOException) {
            null
        } catch (_: JSONException) {
            null
        }
    }
}
