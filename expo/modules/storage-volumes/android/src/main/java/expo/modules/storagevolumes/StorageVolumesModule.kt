package expo.modules.storagevolumes

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.storage.StorageManager
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Tells JS where the phone's own memory sits. It also reports and asks for the "all files" access that lets
 * the app browse that memory by path, and turns a path into an address another app may open.
 */
class StorageVolumesModule : Module() {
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
