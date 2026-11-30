package com.lrs01

import android.app.Activity
import android.content.Intent
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.journeyapps.barcodescanner.ScanIntentResult
import com.journeyapps.barcodescanner.ScanOptions

/**
 * Offline QR scanner (ZXing, built into the app - no internet, no Google Play services).
 * JS: NativeModules.QrScanner.scan(prompt) -> text | null (cancelled)
 */
class QrScannerModule(private val ctx: ReactApplicationContext) :
    ReactContextBaseJavaModule(ctx) {

    private var pending: Promise? = null
    private val requestCode = 0x5143 // "QC"

    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != this@QrScannerModule.requestCode) return
            val promise = pending ?: return
            pending = null
            val result = ScanIntentResult.parseActivityResult(resultCode, data)
            promise.resolve(result.contents) // null when the user pressed Back
        }
    }

    init {
        ctx.addActivityEventListener(listener)
    }

    override fun getName(): String = "QrScanner"

    @ReactMethod
    fun scan(prompt: String?, promise: Promise) {
        val activity = ctx.currentActivity
        if (activity == null) {
            promise.reject("E_NO_ACTIVITY", "Programmanyň ekrany tapylmady")
            return
        }
        if (pending != null) {
            promise.reject("E_BUSY", "Skaner eýýäm açyk")
            return
        }
        pending = promise
        try {
            val options = ScanOptions()
                .setDesiredBarcodeFormats(ScanOptions.QR_CODE)
                .setPrompt(prompt ?: "")
                .setBeepEnabled(true)
                .setOrientationLocked(false) // follow the tablet's rotation
                .setBarcodeImageEnabled(false)
            activity.startActivityForResult(options.createScanIntent(activity), requestCode)
        } catch (e: Exception) {
            pending = null
            promise.reject("E_SCAN", e.message ?: e.toString(), e)
        }
    }
}
