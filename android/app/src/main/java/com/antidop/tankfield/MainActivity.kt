package com.antidop.tankfield

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import java.io.IOException

/**
 * TankField: one full-screen WebView running the game (assets/www/, the Vite build) with WebGL 2.
 * The files are served from https://appassets.androidplatform.net/ so the game keeps its absolute
 * paths (/icons/..., /textures/...) and gets a real origin: garage picks and settings
 * (localStorage) survive between launches.
 *
 * When the phone runs out of memory, Android kills the WebView's page process. Left alone, that
 * takes the whole app down. Instead a fresh WebView is built and the game starts again.
 */
class MainActivity : ComponentActivity() {

    private lateinit var box: FrameLayout
    private lateinit var web: WebView
    private var crashes = 0
    private var lastCrash = 0L

    private val loader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/", WwwHandler())
            .build()
    }

    /** Serves assets/www/<path>; "/" and "/studio" open the game page. */
    private inner class WwwHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            val clean = path.trimStart('/').substringBefore('?').ifEmpty { "index.html" }
            val file = if (clean == "studio" || clean == "studio/") "index.html" else clean
            if (file.contains("..")) return null
            return try {
                val stream = this@MainActivity.getAssets().open("www/$file")
                WebResourceResponse(mime(file), if (isText(file)) "utf-8" else null, stream).apply {
                    responseHeaders = mapOf("Cache-Control" to "no-cache", "Access-Control-Allow-Origin" to "*")
                }
            } catch (_: IOException) {
                WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), null)
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)

        box = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        setContentView(box)
        web = makeWeb()
        hideBars()

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            web.loadUrl(START)
        }

        // Back: close a menu, pause the battle, or leave Studio. In the garage it leaves the app.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(window.tankfield && window.tankfield.back) ? window.tankfield.back() : false") { handled ->
                    if (handled != "true") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                        isEnabled = true
                    }
                }
            }
        })
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun makeWeb(): WebView {
        val w = WebView(this).apply {
            setBackgroundColor(Color.BLACK)
            isFocusable = true
            isFocusableInTouchMode = true
            overScrollMode = View.OVER_SCROLL_NEVER
            with(settings) {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                setSupportMultipleWindows(false)
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                allowFileAccess = false
                allowContentAccess = false
                cacheMode = WebSettings.LOAD_NO_CACHE
                textZoom = 100
            }
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)

                // the game stays inside; e-mail and other links open their own apps
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val url = request.url
                    if (url.host == HOST) return false
                    openOutside(url)
                    return true
                }

                // Android 8+: the page process died (usually memory). Keep the app alive and start over.
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    if (view !== web) { (view.parent as? ViewGroup)?.removeView(view); view.destroy(); return true }
                    val now = SystemClock.elapsedRealtime()
                    crashes = if (now - lastCrash < 120_000) crashes + 1 else 1
                    lastCrash = now
                    box.removeView(view)
                    view.destroy()
                    web = makeWeb()
                    web.loadUrl("$START?crash=$crashes")
                    return true
                }
            }
        }
        box.addView(w, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        w.requestFocus()
        return w
    }

    private fun openOutside(url: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Exception) {
            // no app for this link: ignore
        }
    }

    private fun hideBars() {
        val c = WindowInsetsControllerCompat(window, window.decorView)
        c.hide(WindowInsetsCompat.Type.systemBars())
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideBars()
    }

    override fun onPause() {
        super.onPause()
        web.onPause()
        web.pauseTimers()
    }

    override fun onResume() {
        super.onResume()
        web.resumeTimers()
        web.onResume()
        hideBars()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    companion object {
        private const val HOST = "appassets.androidplatform.net"
        private const val START = "https://$HOST/index.html"

        private val TYPES = mapOf(
            "html" to "text/html", "js" to "text/javascript", "mjs" to "text/javascript",
            "css" to "text/css", "json" to "application/json", "svg" to "image/svg+xml",
            "png" to "image/png", "jpg" to "image/jpeg", "jpeg" to "image/jpeg", "webp" to "image/webp",
            "gif" to "image/gif", "ico" to "image/x-icon", "woff2" to "font/woff2", "woff" to "font/woff",
            "ttf" to "font/ttf", "ogg" to "audio/ogg", "mp3" to "audio/mpeg", "wav" to "audio/wav",
            "m4a" to "audio/mp4", "mp4" to "video/mp4", "webm" to "video/webm", "glb" to "model/gltf-binary",
            "bin" to "application/octet-stream", "wasm" to "application/wasm", "txt" to "text/plain",
        )

        private fun ext(file: String) = file.substringAfterLast('.', "").lowercase()
        private fun mime(file: String) = TYPES[ext(file)] ?: "application/octet-stream"
        private fun isText(file: String) = ext(file) in setOf("html", "js", "mjs", "css", "json", "svg", "txt")
    }
}
