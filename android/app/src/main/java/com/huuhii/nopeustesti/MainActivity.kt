package com.huuhii.nopeustesti

import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import android.os.Bundle
import android.os.Build
import android.view.RoundedCorner
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.*
import androidx.webkit.WebViewAssetLoader

class MainActivity : Activity() {
    private lateinit var game: WebView
    private var geometry = ""
    private var interacted = false
    private var pendingUpdate: ReleaseCheck.Release? = null
    private val preferences by lazy { getSharedPreferences("updates", MODE_PRIVATE) }

    private fun reportGeometry(insets: WindowInsets, force: Boolean = false) {
        val radius = if (Build.VERSION.SDK_INT >= 31) {
            listOf(RoundedCorner.POSITION_TOP_LEFT, RoundedCorner.POSITION_TOP_RIGHT,
                RoundedCorner.POSITION_BOTTOM_LEFT, RoundedCorner.POSITION_BOTTOM_RIGHT)
                .mapNotNull { insets.getRoundedCorner(it)?.radius }.maxOrNull()
        } else null
        val bounds = insets.displayCutout?.boundingRects.orEmpty().joinToString(",") {
            "[${it.left},${it.top},${it.right},${it.bottom}]"
        }
        val next = "{radius:$radius,cutouts:[$bounds]}"
        if (!force && next == geometry) return
        geometry = next
        game.evaluateJavascript("window.dispatchEvent(new CustomEvent('android-geometry',{detail:$next}))", null)
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        window.setDecorFitsSystemWindows(false)
        window.attributes = window.attributes.apply {
            layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
        }
        game = WebView(this)
        // Keep the game centered across the full display, including the cutout.
        game.setOnApplyWindowInsetsListener { _, insets ->
            reportGeometry(insets)
            WindowInsets.Builder(insets).setDisplayCutout(null).build()
        }
        setContentView(game)
        game.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            // The game sizes text and icons together against the LED display.
            textZoom = 100
            allowFileAccess = false
            allowContentAccess = false
        }
        val live = BuildConfig.DEBUG && intent.getBooleanExtra("live", false)
        // Keep debug saves on the existing live origin even when playing offline.
        val debugOrigin = "http://127.0.0.1:8000"
        val bundledRoot = "https://appassets.androidplatform.net/assets"
        val gameUrl = when {
            live -> "$debugOrigin/"
            BuildConfig.DEBUG -> "$debugOrigin/index.html"
            else -> "$bundledRoot/index.html"
        }
        game.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                view.rootWindowInsets?.let { reportGeometry(it, force = true) }
            }

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val url = request.url
                if (BuildConfig.DEBUG && !live && url.toString().startsWith("$debugOrigin/")) {
                    val local = android.net.Uri.parse(bundledRoot + url.encodedPath)
                    return assets.shouldInterceptRequest(local)
                        ?: WebResourceResponse("text/plain", "UTF-8", null)
                }
                return assets.shouldInterceptRequest(url)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
                request.isForMainFrame && request.url.toString() != gameUrl
        }
        game.loadUrl(gameUrl)
        if (!BuildConfig.DEBUG) {
            val url = preferences.getString("url", BuildConfig.UPDATE_URL).orEmpty()
            if (intent.action == "com.huuhii.nopeustesti.UPDATES") configureUpdates(url)
            else if (url.isNotEmpty()) checkUpdates(url, false)
        }
    }

    private fun configureUpdates(url: String) {
        val input = android.widget.EditText(this).apply {
            setSingleLine()
            hint = "Apps Script URL ending in /exec"
            setText(url)
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle("Updates · build ${BuildConfig.VERSION_CODE}")
            .setMessage("Use only the update link from the game creator. This checks Google Sheets at launch.")
            .setView(input)
            .setNegativeButton("Cancel", null)
            .setNeutralButton("Disable") { _, _ -> preferences.edit().putString("url", "").apply() }
            .setPositiveButton("Save and check", null)
            .show()
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
            val value = input.text.toString().trim()
            if (!ReleaseCheck.valid(value)) {
                input.error = "Enter the Google Apps Script /exec URL"
            } else {
                preferences.edit().putString("url", value).apply()
                dialog.dismiss()
                interacted = false
                checkUpdates(value, true)
            }
        }
    }

    private fun checkUpdates(url: String, manual: Boolean) {
        Thread {
            val release = ReleaseCheck.latest(url)
            runOnUiThread {
                if (isDestroyed || isFinishing) return@runOnUiThread
                if (release != null && release.code > BuildConfig.VERSION_CODE) {
                    pendingUpdate = release
                    offerUpdate()
                } else if (manual) {
                    val message = if (release == null) "Could not check for updates" else "Up to date"
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
                }
            }
        }.start()
    }

    override fun onUserInteraction() {
        super.onUserInteraction()
        interacted = true
    }

    private fun offerUpdate() {
        val release = pendingUpdate ?: return
        // A slow connection must never put a dialog over a running game.
        if (interacted || !hasWindowFocus()) return
        pendingUpdate = null
        AlertDialog.Builder(this)
            .setTitle("Nopeustesti update available")
            .setMessage("Open build ${release.code} in Google Drive? Download and open the APK to update your game.")
            .setNegativeButton("Later", null)
            .setPositiveButton("Open Drive") { _, _ ->
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(release.download)))
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(this, "A browser is required to download updates.", Toast.LENGTH_LONG).show()
                }
            }.show()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) window.insetsController?.apply {
            systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsets.Type.systemBars())
        }
        if (hasFocus) offerUpdate()
    }

    override fun onPause() {
        game.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        game.onResume()
    }

    override fun onDestroy() {
        game.destroy()
        super.onDestroy()
    }
}
