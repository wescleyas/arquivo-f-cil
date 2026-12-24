package expo.modules.storagevolumes

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.storage.StorageManager
import android.provider.DocumentsContract
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Lists the phone's storage volumes (internal, SD card, USB drive) and tells JS when one is
 * plugged in, mounted or removed. It also reports and asks for the "all files" access that lets
 * the app browse the phone's memory by path, and turns a path into an address another app may open.
 */
class StorageVolumesModule : Module() {
  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("LovableStorageVolumes")

    Events("onChange")

    Function("getSnapshot") {
      snapshot()
    }

    Function("openAllFilesSettings") {
      openAllFilesSettings()
    }

    Function("contentUri") { path: String ->
      contentUri(path)
    }

    OnStartObserving("onChange") {
      register()
    }

    OnStopObserving("onChange") {
      unregister()
    }

    OnDestroy {
      unregister()
    }
  }

  private fun snapshot(): Map<String, Any?> {
    val volumes = mutableListOf<Map<String, Any?>>()
    var usbStorageDevices = 0
    val context = appContext.reactContext

    if (context != null) {
      try {
        val storageManager = context.getSystemService(Context.STORAGE_SERVICE) as? StorageManager
        val storageVolumes = storageManager?.storageVolumes ?: emptyList()
        for (volume in storageVolumes) {
          val state = volume.state
          var initialUri: String? = null
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val intent = volume.createOpenDocumentTreeIntent()
            @Suppress("DEPRECATION")
            val uri: Uri? = intent.getParcelableExtra(DocumentsContract.EXTRA_INITIAL_URI)
            initialUri = uri?.toString()
          }
          volumes.add(
            mapOf(
              "id" to (volume.uuid ?: "primary"),
              "name" to (volume.getDescription(context) ?: ""),
              "removable" to volume.isRemovable,
              "primary" to volume.isPrimary,
              "mounted" to (state == Environment.MEDIA_MOUNTED || state == Environment.MEDIA_MOUNTED_READ_ONLY),
              "readOnly" to (state == Environment.MEDIA_MOUNTED_READ_ONLY),
              "initialUri" to initialUri,
              "path" to volumePath(volume)
            )
          )
        }
      } catch (error: Exception) {
        // The volume list stays empty; JS falls back to the folder picker.
      }

      try {
        val usbManager = context.getSystemService(Context.USB_SERVICE) as? UsbManager
        val devices = usbManager?.deviceList?.values ?: emptyList()
        for (device in devices) {
          var isStorage = device.deviceClass == UsbConstants.USB_CLASS_MASS_STORAGE
          for (index in 0 until device.interfaceCount) {
            if (device.getInterface(index).interfaceClass == UsbConstants.USB_CLASS_MASS_STORAGE) {
              isStorage = true
            }
          }
          if (isStorage) {
            usbStorageDevices += 1
          }
        }
      } catch (error: Exception) {
        // Phones without USB host support report no devices.
      }
    }

    return mapOf(
      "volumes" to volumes,
      "usbStorageDevices" to usbStorageDevices,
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

  private fun register() {
    if (receiver != null) {
      return
    }
    val context = appContext.reactContext ?: return
    val created = object : BroadcastReceiver() {
      override fun onReceive(receiverContext: Context?, intent: Intent?) {
        try {
          sendEvent("onChange", snapshot())
        } catch (error: Exception) {
          // The next read from JS picks the change up.
        }
      }
    }
    val media = IntentFilter()
    media.addAction(Intent.ACTION_MEDIA_MOUNTED)
    media.addAction(Intent.ACTION_MEDIA_UNMOUNTED)
    media.addAction(Intent.ACTION_MEDIA_REMOVED)
    media.addAction(Intent.ACTION_MEDIA_BAD_REMOVAL)
    media.addAction(Intent.ACTION_MEDIA_EJECT)
    media.addAction(Intent.ACTION_MEDIA_CHECKING)
    media.addDataScheme("file")

    val usb = IntentFilter()
    usb.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED)
    usb.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED)

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.registerReceiver(created, media, Context.RECEIVER_EXPORTED)
        context.registerReceiver(created, usb, Context.RECEIVER_EXPORTED)
      } else {
        @Suppress("UnspecifiedRegisterReceiverFlag")
        context.registerReceiver(created, media)
        @Suppress("UnspecifiedRegisterReceiverFlag")
        context.registerReceiver(created, usb)
      }
      receiver = created
    } catch (error: Exception) {
      receiver = null
    }
  }

  private fun unregister() {
    val current = receiver ?: return
    receiver = null
    try {
      appContext.reactContext?.unregisterReceiver(current)
    } catch (error: Exception) {
      // Already unregistered.
    }
  }
}
