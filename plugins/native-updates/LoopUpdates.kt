package __PACKAGE__

import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.File
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

class LoopUpdatesModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val executor = Executors.newSingleThreadExecutor()
    private var verifiedFile: File? = null
    private var verifiedHash: String? = null
    override fun getName() = "LoopUpdates"
    @Suppress("DEPRECATION")
    override fun getConstants(): Map<String, Any> {
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        val code = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()
        return mapOf("version" to (info.versionName ?: "0.0.0"), "versionCode" to code.toDouble())
    }

    @ReactMethod fun addListener(name: String) {}
    @ReactMethod fun removeListeners(count: Int) {}

    private fun safeUrl(value: String): URL {
        val url = URL(value)
        require(url.protocol == "https" && url.host == "clpiran.com" && (url.port == -1 || url.port == 443)) { "Untrusted update origin" }
        require(url.path.matches(Regex("/downloads/android/(LoopUser|LoopTech)-[0-9]+\\.[0-9]+\\.[0-9]+\\.apk"))) { "Untrusted update path" }
        require(url.userInfo == null) { "Invalid URL" }
        return url
    }

    private fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().buffered().use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) { val n = input.read(buffer); if (n < 0) break; digest.update(buffer, 0, n) }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    @Suppress("DEPRECATION")
    private fun signerHashes(info: PackageInfo): Set<String> {
        val signers = if (Build.VERSION.SDK_INT >= 28) info.signingInfo?.apkContentsSigners else info.signatures
        return signers?.map { signature -> MessageDigest.getInstance("SHA-256").digest(signature.toByteArray()).joinToString("") { "%02x".format(it) } }?.toSet() ?: emptySet()
    }

    @Suppress("DEPRECATION")
    private fun verifyPackage(file: File) {
        val flags = if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES
        val installed = context.packageManager.getPackageInfo(context.packageName, flags)
        val archive = context.packageManager.getPackageArchiveInfo(file.absolutePath, flags) ?: error("Invalid APK")
        require(archive.packageName == context.packageName) { "APK belongs to another application" }
        val currentVersion = if (Build.VERSION.SDK_INT >= 28) installed.longVersionCode else installed.versionCode.toLong()
        val archiveVersion = if (Build.VERSION.SDK_INT >= 28) archive.longVersionCode else archive.versionCode.toLong()
        require(archiveVersion > currentVersion) { "APK is not a newer version" }
        val installedSigners = signerHashes(installed)
        require(installedSigners.isNotEmpty() && installedSigners == signerHashes(archive)) { "APK signing certificate differs" }
    }

    private val downloads = context.getSystemService(DownloadManager::class.java)
    private val saved = context.getSharedPreferences("loop-update-download", Context.MODE_PRIVATE)

    private fun status(expectedHash: String): WritableMap {
        val state = Arguments.createMap()
        fun result(name: String, progress: Int): WritableMap {
            state.putString("status", name)
            state.putInt("progress", progress)
            return state
        }
        if (!expectedHash.equals(saved.getString("hash", null), true)) return result("available", 0)
        val id = saved.getLong("id", -1)
        if (id < 0) return result("available", 0)
        val cursor = downloads.query(DownloadManager.Query().setFilterById(id))
        cursor?.use {
            if (!it.moveToFirst()) return result("error", 0)
            val downloadStatus = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
            val size = saved.getLong("bytes", 0)
            when (downloadStatus) {
                DownloadManager.STATUS_FAILED -> return result("error", 0)
                DownloadManager.STATUS_SUCCESSFUL -> {
                    val ready = File(context.cacheDir, "loop-updates/update.apk")
                    if (verifiedFile != ready || verifiedHash != expectedHash || !ready.exists()) {
                        val source = File(context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "loop-update-$expectedHash.apk")
                        require(source.isFile && source.length() == size) { "Incorrect APK size" }
                        ready.parentFile?.mkdirs()
                        val partial = File(ready.parentFile, "verified.apk.part")
                        try {
                            source.copyTo(partial, overwrite = true)
                            require(sha256(partial).equals(expectedHash, true)) { "APK hash differs from published release" }
                            verifyPackage(partial)
                            require(partial.renameTo(ready)) { "Could not save verified update" }
                            verifiedFile = ready
                            verifiedHash = expectedHash
                        } finally {
                            partial.delete()
                        }
                    }
                    return result("ready", 100)
                }
                else -> {
                    val received = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                    return result("downloading", if (size > 0) (received * 100 / size).coerceIn(0, 99).toInt() else 0)
                }
            }
        }
        return result("error", 0)
    }

    @ReactMethod fun getDownloadState(options: ReadableMap, promise: Promise) {
        executor.execute {
            try {
                promise.resolve(status(options.getString("sha256")?.lowercase() ?: error("Missing hash")))
            } catch (error: Exception) {
                promise.reject("UPDATE_DOWNLOAD_FAILED", error.message, error)
            }
        }
    }

    @ReactMethod fun downloadUpdate(options: ReadableMap, promise: Promise) {
        executor.execute {
            try {
                val hash = options.getString("sha256")?.lowercase() ?: error("Missing hash")
                require(hash.matches(Regex("[a-f0-9]{64}"))) { "Invalid hash" }
                val bytes = options.getDouble("bytes").toLong()
                require(bytes in 1024..536870912) { "Invalid APK size" }
                val url = safeUrl(options.getString("url") ?: error("Missing URL"))
                val existing = runCatching { status(hash) }.getOrNull()
                if (existing?.getString("status") in listOf("downloading", "ready")) {
                    promise.resolve(existing)
                    return@execute
                }
                val previous = saved.getLong("id", -1)
                if (previous >= 0) downloads.remove(previous)
                verifiedFile = null
                verifiedHash = null
                val request = DownloadManager.Request(Uri.parse(url.toString()))
                    .setTitle("Loop")
                    .setDescription("دانلود به‌روزرسانی لوپ")
                    .setMimeType("application/vnd.android.package-archive")
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, "loop-update-$hash.apk")
                val id = downloads.enqueue(request)
                if (!saved.edit().putString("hash", hash).putLong("id", id).putLong("bytes", bytes).commit()) {
                    downloads.remove(id)
                    error("Could not save download state")
                }
                promise.resolve(status(hash))
            } catch (error: Exception) {
                promise.reject("UPDATE_DOWNLOAD_FAILED", error.message, error)
            }
        }
    }

    @ReactMethod fun installUpdate(promise: Promise) {
        executor.execute {
            try {
                val file = verifiedFile ?: error("Download a verified update first")
                require(file.exists() && sha256(file).equals(verifiedHash, true)) { "Cached APK changed" }
                verifyPackage(file)
                if (Build.VERSION.SDK_INT >= 26 && !context.packageManager.canRequestPackageInstalls()) {
                    promise.resolve("permission_required"); return@execute
                }
                val uri = FileProvider.getUriForFile(context, context.packageName + ".loopupdates", file)
                val intent = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent); promise.resolve("installer_opened")
            } catch (error: Exception) { promise.reject("UPDATE_INSTALL_FAILED", error.message, error) }
        }
    }

    @ReactMethod fun openInstallSettings(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (error: Exception) { promise.reject("UPDATE_SETTINGS_FAILED", error.message, error) }
    }
}

class LoopUpdatesPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(LoopUpdatesModule(context))
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
