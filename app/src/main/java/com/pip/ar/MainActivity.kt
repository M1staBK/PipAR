package com.pip.ar

import android.Manifest
import android.app.Activity
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebView

class MainActivity : Activity() {
    @Volatile private var mood = "happy"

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
        Icons.set(this, mood)
        Icons.schedule(this)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.addJavascriptInterface(Bridge(), "Android")
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                request.grant(request.resources)
            }
        }
        setContentView(web)
        requestPermissions(arrayOf(Manifest.permission.CAMERA), 1)
        web.loadUrl("file:///android_asset/index.html")
    }
}
