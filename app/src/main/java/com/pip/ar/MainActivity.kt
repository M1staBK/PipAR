package com.pip.ar

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView

class MainActivity : Activity() {
    @Volatile private var mood = "happy"
    private lateinit var web: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    // true while the gallery is open, so the launcher icon is not swapped under our feet
    private var picking = false
    private val pickRequest = 7

    inner class Bridge {
        @JavascriptInterface
        fun mood(value: String) {
            if (value in Icons.moods) mood = value
        }
    }

    override fun onStart() {
        super.onStart()
        Icons.cancel(this)
    }

    override fun onStop() {
        super.onStop()
        if (picking) return
        Icons.set(this, mood)
        Icons.schedule(this)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.addJavascriptInterface(Bridge(), "Android")
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: WebChromeClient.FileChooserParams?
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                val pick = Intent(Intent.ACTION_GET_CONTENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*")
                return try {
                    picking = true
                    startActivityForResult(Intent.createChooser(pick, "Choose a picture or GIF"), pickRequest)
                    true
                } catch (e: ActivityNotFoundException) {
                    picking = false
                    fileCallback = null
                    false
                }
            }
        }
        setContentView(web)
        web.loadUrl("file:///android_asset/index.html")
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != pickRequest) return
        picking = false
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
        fileCallback = null
    }

    // the back button first closes whatever is open inside the app
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("!!(window.goBack && window.goBack())") { handled ->
            if (handled != "true") finish()
        }
    }
}
