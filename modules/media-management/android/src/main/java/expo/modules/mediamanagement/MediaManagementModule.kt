package expo.modules.mediamanagement

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MediaManagementModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MediaManagement")

    Function("canManageMedia") {
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && MediaStore.canManageMedia(context)
    }

    // Opens the "Media management" settings page for this app.
    Function("openManageMediaSettings") {
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        activity.startActivity(
          Intent(
            Settings.ACTION_REQUEST_MANAGE_MEDIA,
            Uri.parse("package:${activity.packageName}")
          )
        )
      }
    }
  }
}
