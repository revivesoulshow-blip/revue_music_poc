package com.revivesoulmusic.app

import android.content.Intent
import android.provider.Settings
import androidx.mediarouter.app.SystemOutputSwitcherDialogController
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.uimanager.ViewManager

/** Opens the system's own picker for speakers, headphones and other outputs. */
class AudioOutputModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

  override fun getName() = "AudioOutput"

  @ReactMethod
  fun show(promise: Promise) {
    UiThreadUtil.runOnUiThread {
      try {
        val host = context.currentActivity ?: context
        if (!SystemOutputSwitcherDialogController.showDialog(host)) {
          // Phones without the picker: Bluetooth settings are where outputs change.
          host.startActivity(
              Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
        promise.resolve(null)
      } catch (error: RuntimeException) {
        promise.reject("unavailable", "The audio output picker is unavailable.", error)
      }
    }
  }
}

class AudioOutputPackage : ReactPackage {
  @Deprecated("Deprecated in React Native; still how small local modules register.")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
      listOf(AudioOutputModule(reactContext))

  override fun createViewManagers(
      reactContext: ReactApplicationContext
  ): List<ViewManager<*, *>> = emptyList()
}
