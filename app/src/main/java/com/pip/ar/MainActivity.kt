package com.pip.ar

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.graphics.SurfaceTexture
import android.hardware.Camera
import android.view.TextureView
import android.widget.FrameLayout
import android.widget.Toast
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView

@Suppress("DEPRECATION")
class MainActivity : Activity(), TextureView.SurfaceTextureListener {
    private lateinit var preview: TextureView
    private var camera: Camera? = null
    private var wanted = false

    private fun startCamera() {
        val surface = preview.surfaceTexture ?: return
        if (!wanted || camera != null) return
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) return
        try {
            val cam = Camera.open() ?: return
            camera = cam
            val params = cam.parameters
            val size = params.supportedPreviewSizes.filter { it.width <= 1920 }.maxByOrNull { it.width * it.height }
            if (size != null) {
                params.setPreviewSize(size.width, size.height)
                // the sensor is landscape, so width and height swap in portrait; crop instead of stretching
                val viewW = preview.width.toFloat()
                val viewH = preview.height.toFloat()
                val scale = maxOf(viewW / size.height, viewH / size.width)
                preview.scaleX = size.height * scale / viewW
                preview.scaleY = size.width * scale / viewH
            }
            if ("continuous-picture" in (params.supportedFocusModes ?: emptyList())) params.focusMode = "continuous-picture"
            cam.parameters = params
            cam.setDisplayOrientation(90)
            cam.setPreviewTexture(surface)
            cam.startPreview()
        } catch (e: Exception) {
            stopCamera()
            Toast.makeText(this, "Camera could not start", Toast.LENGTH_SHORT).show()
        }
    }

    private fun stopCamera() {
        camera?.stopPreview()
        camera?.release()
        camera = null
    }

    override fun onResume() {
        super.onResume()
        startCamera()
    }

    override fun onPause() {
        stopCamera()
        super.onPause()
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        if (results.firstOrNull() == PackageManager.PERMISSION_GRANTED) startCamera()
        else Toast.makeText(this, "Allow camera access in Settings", Toast.LENGTH_LONG).show()
    }

    override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) = startCamera()
    override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {}
    override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}
    override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
        stopCamera()
        return true
    }

    @Volatile private var mood = "happy"

    inner class Bridge {
        @JavascriptInterface
        fun camera(on: Boolean) = runOnUiThread {
            wanted = on
            preview.alpha = if (on) 1f else 0f
            if (!on) stopCamera()
            else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) startCamera()
            else requestPermissions(arrayOf(Manifest.permission.CAMERA), 1)
        }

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
        web.addJavascriptInterface(Bridge(), "Android")
        web.setBackgroundColor(0)
        preview = TextureView(this)
        preview.alpha = 0f
        preview.surfaceTextureListener = this
        val root = FrameLayout(this)
        root.addView(preview)
        root.addView(web)
        setContentView(root)
        web.loadUrl("file:///android_asset/index.html")
    }
}
