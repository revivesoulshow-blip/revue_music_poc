package com.revivesoulmusic.app

import android.os.Build
import android.view.View
import android.view.Window
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.interfaces.ExtraWindowEventListener

internal object KeyboardInsets : ExtraWindowEventListener {
  fun install(window: Window) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
    val content = window.findViewById<View>(android.R.id.content) ?: return
    val originalBottom = content.paddingBottom
    val position = IntArray(2)

    fun apply(insets: WindowInsetsCompat) {
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
      content.getLocationOnScreen(position)
      // Edge-to-edge windows can stay full height when the IME opens. Only
      // compensate for the part the system has not already resized.
      val keyboardTop = window.windowManager.currentWindowMetrics.bounds.bottom - ime
      val overlap = if (ime > 0) {
        (position[1] + content.height - keyboardTop).coerceAtLeast(0)
      } else {
        0
      }
      val bottom = originalBottom + overlap
      if (content.paddingBottom != bottom) {
        content.setPadding(content.paddingLeft, content.paddingTop, content.paddingRight, bottom)
      }
    }

    ViewCompat.setOnApplyWindowInsetsListener(content) { _, insets ->
      apply(insets)
      insets
    }
    content.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ ->
      ViewCompat.getRootWindowInsets(content)?.let(::apply)
    }
    ViewCompat.requestApplyInsets(content)
  }

  override fun onExtraWindowCreate(window: Window) = install(window)

  override fun onExtraWindowDestroy(window: Window) = Unit
}
