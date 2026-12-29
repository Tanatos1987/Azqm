package expo.modules.azqmsteps

import android.Manifest
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.Bundle
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AzqmStepsModule : Module() {
  private val context: Context get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()
  private val store by lazy { StepStore(context) }
  private val recorder by lazy { StepRecorder(context) }

  override fun definition() = ModuleDefinition {
    Name("AzqmSteps")

    Function("isSupported") { recorder.isSupported() }

    AsyncFunction("getPermission") { promise: Promise ->
      if (GRANTED_AT_INSTALL) promise.resolve(granted()) else Permissions.getPermissionsWithPermissionsManager(appContext.permissions, promise, Manifest.permission.ACTIVITY_RECOGNITION)
    }

    AsyncFunction("requestPermission") { promise: Promise ->
      if (GRANTED_AT_INSTALL) promise.resolve(granted()) else Permissions.askForPermissionsWithPermissionsManager(appContext.permissions, promise, Manifest.permission.ACTIVITY_RECOGNITION)
    }

    AsyncFunction("start") Coroutine { ->
      recorder.subscribe()
      store.on = true
      StepWorker.plan(context)
    }

    AsyncFunction("stop") Coroutine { ->
      store.on = false
      StepWorker.plan(context)
      recorder.unsubscribe()
    }

    AsyncFunction("days") Coroutine { -> if (store.on) recorder.collect(store, 10) else store.days }

    AsyncFunction("between") Coroutine { from: Double, to: Double -> recorder.read(maxOf(from.toLong(), store.since), to.toLong()) }

    AsyncFunction("reset") Coroutine { ->
      store.forget(System.currentTimeMillis())
      store.widget = null
      Widgets.refresh(context)
    }

    Function("setWidgets") { json: String ->
      if (json != store.widget) store.widget = json
      Widgets.refresh(context)
    }

    Function("pinWidget") { size: String ->
      val manager = AppWidgetManager.getInstance(context)
      val widget = if (size == "big") StepsWidgetBig::class.java else StepsWidgetSmall::class.java
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.isRequestPinAppWidgetSupported && manager.requestPinAppWidget(ComponentName(context, widget), null, null)
    }
  }

  /** Before Android 10 the permission comes with the installation. */
  private fun granted() = Bundle().apply {
    putBoolean("granted", true)
    putBoolean("canAskAgain", true)
    putString("status", "granted")
    putString("expires", "never")
  }

  private companion object {
    val GRANTED_AT_INSTALL = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
  }
}
