package com.lrs01

import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream

/**
 * Saves a photo taken by react-native-image-picker under a given file name.
 *
 * Android 10+ : shared folder  Pictures/LORS  (MediaStore, no permission needed;
 *               visible in the Files app and the gallery, kept after uninstall)
 * Android 7-9 : app folder     Android/data/com.lrs01/files/Pictures/LORS
 */
class PhotoStorageModule(private val ctx: ReactApplicationContext) :
    ReactContextBaseJavaModule(ctx) {

    override fun getName(): String = "PhotoStorage"

    private val folder = "LORS"

    private fun openSource(sourceUri: String): InputStream =
        if (sourceUri.startsWith("content://")) {
            ctx.contentResolver.openInputStream(Uri.parse(sourceUri))
                ?: throw IllegalStateException("Cannot open $sourceUri")
        } else {
            FileInputStream(File(sourceUri.removePrefix("file://")))
        }

    private fun safe(fileName: String): String {
        val n = fileName.replace(Regex("[\\\\/:*?\"<>|\\r\\n\\t]+"), " ").trim()
        return if (n.isEmpty()) "photo_${System.currentTimeMillis()}.jpg" else n
    }

    @ReactMethod
    fun copyToPhotos(sourceUri: String, fileName: String, promise: Promise) {
        try {
            val name = safe(fileName)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = ctx.contentResolver
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                    put(MediaStore.MediaColumns.MIME_TYPE, "image/jpeg")
                    put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/$folder")
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("MediaStore insert failed")
                try {
                    openSource(sourceUri).use { input ->
                        (resolver.openOutputStream(uri)
                            ?: throw IllegalStateException("Cannot write $uri")).use { out -> input.copyTo(out) }
                    }
                    values.clear()
                    values.put(MediaStore.MediaColumns.IS_PENDING, 0)
                    resolver.update(uri, values, null, null)
                } catch (e: Exception) {
                    resolver.delete(uri, null, null) // don't leave an empty file
                    throw e
                }
                promise.resolve("${Environment.DIRECTORY_PICTURES}/$folder/$name")
            } else {
                val base = ctx.getExternalFilesDir(Environment.DIRECTORY_PICTURES) ?: ctx.filesDir
                val dir = File(base, folder)
                if (!dir.exists()) dir.mkdirs()
                val dest = File(dir, name)
                openSource(sourceUri).use { i -> FileOutputStream(dest).use { o -> i.copyTo(o) } }
                promise.resolve(dest.absolutePath)
            }
        } catch (e: Exception) {
            promise.reject("E_SAVE", e.message ?: e.toString(), e)
        }
    }
}