package expo.modules.storagevolumes

import android.content.Context
import android.content.Intent
import android.icu.text.CollationKey
import android.icu.text.Collator
import android.icu.text.RuleBasedCollator
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.storage.StorageManager
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.nio.charset.Charset
import java.util.Locale
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.zip.ZipException
import java.util.zip.ZipFile
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** One item of a folder being listed, with the key its name is ordered by. */
private class Listed(val file: File, val folder: Boolean, val key: CollationKey)

/**
 * Tells JS where the phone's own memory sits. It also reports and asks for the "all files" access that lets
 * the app browse that memory by path, turns a path into an address another app may open, lists and measures
 * folders, and reads and extracts zip files without loading them into memory.
 */
class StorageVolumesModule : Module() {
  // Folders are read on threads of their own, away from the single queue the other functions share, so the long
  // measurement of a big folder never holds back the listing of the folder being opened.
  private val quick: ExecutorService = Executors.newFixedThreadPool(4)
  private val slow: ExecutorService = Executors.newFixedThreadPool(2)

  private fun answer(executor: ExecutorService, promise: Promise, work: () -> Any?) {
    executor.execute {
      try {
        promise.resolve(work())
      } catch (error: Throwable) {
        promise.reject("ERR_FOLDER", error.message, error)
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("LovableStorageVolumes")

    Function("getSnapshot") {
      snapshot()
    }

    Function("openAllFilesSettings") {
      openAllFilesSettings()
    }

    Function("contentUri") { path: String ->
      contentUri(path)
    }

    Events("onExtractProgress")

    AsyncFunction("zipEntries") { path: String ->
      withZip(path) { zip -> zip.entries().toList().map { it.name } }
    }

    AsyncFunction("listFolder") { path: String, promise: Promise ->
      answer(quick, promise) { listFolder(path) }
    }

    AsyncFunction("folderStats") { path: String, deep: Boolean, promise: Promise ->
      answer(if (deep) slow else quick, promise) { folderStats(path, deep) }
    }

    AsyncFunction("extractZip") { path: String, destination: String, entries: List<String>, strip: Int ->
      extractZip(path, destination, entries, strip)
    }
  }

  /**
   * Everything a folder shows, already in the order it is read on screen: folders first, then names in alphabetical
   * order, ignoring capitals and accents and counting numbers as numbers (Foto 2 before Foto 10). The system's
   * hidden items are left out. One answer for the whole folder, as four lists of the same length.
   */
  private fun listFolder(path: String): Map<String, Any?> {
    val children = File(path).listFiles() ?: throw IOException("The folder cannot be read")
    val collator = Collator.getInstance(Locale("pt", "BR"))
    collator.strength = Collator.PRIMARY
    if (collator is RuleBasedCollator) {
      collator.numericCollation = true
    }
    val listed = children
      .filter { !it.name.startsWith(".") }
      .map { Listed(it, it.isDirectory, collator.getCollationKey(it.name)) }
      .sortedWith(compareBy<Listed> { !it.folder }.thenBy { it.key })
    return mapOf(
      "names" to listed.map { it.file.name },
      "folders" to listed.map { it.folder },
      "sizes" to listed.map { if (it.folder) 0.0 else it.file.length().toDouble() },
      "modified" to listed.map { it.file.lastModified().toDouble() }
    )
  }

  /**
   * How many items a folder shows when opened and, when `deep`, the bytes of everything inside it, however deep.
   * The system's hidden items are not counted as items, but their size is part of the folder's.
   */
  private fun folderStats(path: String, deep: Boolean): Map<String, Any?> {
    val children = File(path).listFiles() ?: throw IOException("The folder cannot be read")
    val items = children.count { !it.name.startsWith(".") }
    if (!deep) {
      return mapOf("items" to items, "size" to null)
    }
    var size = 0L
    val pending = ArrayDeque<File>()
    pending.addAll(children)
    while (pending.isNotEmpty()) {
      val file = pending.removeLast()
      if (file.isDirectory) {
        file.listFiles()?.let { pending.addAll(it) }
      } else {
        size += file.length()
      }
    }
    return mapOf("items" to items, "size" to size.toDouble())
  }

  /** Opens a zip whose names are UTF-8, or, failing that, written the way old programs wrote them. */
  private fun <T> withZip(path: String, block: (ZipFile) -> T): T {
    val file = File(path)
    try {
      return ZipFile(file, Charsets.UTF_8).use(block)
    } catch (error: IllegalArgumentException) {
      // A name that is not UTF-8: read again below.
    } catch (error: ZipException) {
      // Some Android versions report such a name this way.
    }
    val legacy = if (Charset.isSupported("IBM437")) Charset.forName("IBM437") else Charsets.ISO_8859_1
    return ZipFile(file, legacy).use(block)
  }

  /**
   * Writes the named entries into a new folder, each without its first `strip` characters. The folder must not
   * exist, nothing is written outside it, and a failure leaves no half-extracted folder behind.
   */
  private fun extractZip(path: String, destination: String, entries: List<String>, strip: Int): Int {
    val target = File(destination)
    if (target.exists()) {
      throw IOException("The destination already exists")
    }
    try {
      return withZip(path) { zip ->
        val wanted = entries.toHashSet()
        // Every name is read before anything is written, so a zip with unreadable names fails with nothing done.
        val chosen = zip.entries().toList().filter { wanted.contains(it.name) }
        if (!target.mkdirs() && !target.isDirectory) {
          throw IOException("The destination cannot be created")
        }
        val root = target.canonicalPath + File.separator
        val buffer = ByteArray(64 * 1024)
        var done = 0
        for (entry in chosen) {
          done += 1
          val relative = entry.name.replace('\\', '/').drop(strip).trim('/')
          if (relative.isEmpty()) {
            continue
          }
          val output = File(target, relative)
          if (!output.canonicalPath.startsWith(root)) {
            continue
          }
          if (entry.isDirectory) {
            output.mkdirs()
          } else {
            output.parentFile?.mkdirs()
            zip.getInputStream(entry).use { input ->
              FileOutputStream(output).use { stream ->
                while (true) {
                  val read = input.read(buffer)
                  if (read < 0) break
                  stream.write(buffer, 0, read)
                }
              }
            }
            if (entry.time > 0) {
              output.setLastModified(entry.time)
            }
          }
          if (done % 20 == 0 || done == chosen.size) {
            sendEvent("onExtractProgress", mapOf("done" to done, "total" to chosen.size))
          }
        }
        chosen.size
      }
    } catch (error: Exception) {
      target.deleteRecursively()
      throw error
    }
  }

  private fun snapshot(): Map<String, Any?> {
    val volumes = mutableListOf<Map<String, Any?>>()
    val context = appContext.reactContext

    if (context != null) {
      try {
        val storageManager = context.getSystemService(Context.STORAGE_SERVICE) as? StorageManager
        val storageVolumes = storageManager?.storageVolumes ?: emptyList()
        for (volume in storageVolumes) {
          if (!volume.isPrimary) {
            continue
          }
          volumes.add(
            mapOf(
              "id" to (volume.uuid ?: "primary"),
              "name" to (volume.getDescription(context) ?: ""),
              "primary" to true,
              "path" to volumePath(volume)
            )
          )
        }
      } catch (error: Exception) {
        // The list stays empty and the app says the folders cannot be shown.
      }
    }

    return mapOf(
      "volumes" to volumes,
      "access" to access()
    )
  }

  private fun volumePath(volume: android.os.storage.StorageVolume): String? {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) volume.directory?.absolutePath else null
    } catch (error: Exception) {
      null
    }
  }

  /** "granted", "needed", or "unavailable" on Android 10 and older, where this access does not exist. */
  private fun access(): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      return "unavailable"
    }
    return try {
      if (Environment.isExternalStorageManager()) "granted" else "needed"
    } catch (error: Exception) {
      "unavailable"
    }
  }

  private fun openAllFilesSettings(): Boolean {
    val context = appContext.reactContext ?: return false
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      return false
    }
    try {
      val intent = Intent(
        Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
        Uri.parse("package:" + context.packageName)
      )
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      return true
    } catch (error: Exception) {
      // Some phones only have the list of all apps.
    }
    return try {
      val intent = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      true
    } catch (error: Exception) {
      false
    }
  }

  private fun contentUri(path: String): String? {
    val context = appContext.reactContext ?: return null
    return try {
      FileProvider.getUriForFile(context, context.packageName + ".StorageVolumesFileProvider", File(path)).toString()
    } catch (error: Exception) {
      null
    }
  }
}
