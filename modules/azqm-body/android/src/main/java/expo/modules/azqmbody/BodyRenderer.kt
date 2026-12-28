package expo.modules.azqmbody

import android.content.Context
import android.graphics.SurfaceTexture
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import android.view.Choreographer
import kotlin.math.abs
import kotlin.math.pow

/** What to draw: "person" + m1…w2, or "mannequin" / "scan" + male / female. */
internal data class Figure(val kind: String, val who: String)

internal interface Scene {
  /** [shape] −1.1…1.15, [seconds] since the start, [live] = may move. */
  fun draw(width: Int, height: Int, shape: Float, seconds: Float, live: Boolean)

  /** Something new to show although nothing was asked for (a film frame, a turn that is slowing down). */
  fun wantsFrame(live: Boolean): Boolean

  fun setLive(live: Boolean) = Unit
  fun turn(radians: Float) = Unit
  fun letGo() = Unit
  fun release()
}

/** Draws on its own thread, at most 30 pictures a second, and only when something changes. Never throws into the app. */
internal class BodyRenderer(
  private val context: Context,
  private val surface: SurfaceTexture,
  private var width: Int,
  private var height: Int,
  private val ready: () -> Unit,
  private val fail: (String) -> Unit,
) : Choreographer.FrameCallback {
  private val thread = HandlerThread("AzqmBody").apply { start() }
  private val handler = Handler(thread.looper)

  // Everything below is touched only on [thread].
  private var egl: Egl? = null
  private var scene: Scene? = null
  private var figure: Figure? = null
  private var shape = 0f
  private var target = 0f
  private var live = false
  private var dirty = false
  private var waiting = false
  private var broken = false
  private var announced = false
  private var last = 0L
  private var start = 0L

  fun show(next: Figure, nextShape: Float, run: Boolean) = task {
    if (next != figure) {
      scene?.release()
      scene = null
      if (egl == null) egl = Egl(surface)
      scene = if (next.kind == "person") PersonScene(context, next.who, handler) { wake() } else MeshScene(context, next.who, next.kind == "scan")
      if (figure == null) shape = nextShape
      figure = next
      live = false
      dirty = true
    }
    if (target != nextShape) {
      target = nextShape
      dirty = true
    }
    if (live != run) {
      live = run
      scene?.setLive(run)
      dirty = true
    }
    if (dirty || live) wake()
  }

  fun resize(w: Int, h: Int) = task {
    width = w
    height = h
    dirty = true
    wake()
  }

  fun turn(radians: Float) = task {
    scene?.turn(radians)
    dirty = true
    wake()
  }

  fun letGo() = task {
    scene?.letGo()
    wake()
  }

  fun quit() {
    handler.post {
      Choreographer.getInstance().removeFrameCallback(this)
      free()
      surface.release()
      thread.quitSafely()
    }
  }

  private fun wake() {
    if (waiting || broken) return
    waiting = true
    Choreographer.getInstance().postFrameCallback(this)
  }

  override fun doFrame(now: Long) {
    waiting = false
    guard {
      val scene = scene ?: return@guard
      if (start == 0L) start = now
      // The screen may run at 60, 90 or 120; every other call is simply skipped.
      if (now - last < 30_000_000L) return@guard wake()
      val step = ((now - last) / 1e9f).coerceIn(0.01f, 0.1f)
      val easing = abs(target - shape) > 0.002f
      if (dirty || easing || scene.wantsFrame(live)) {
        shape = if (live && easing) shape + (target - shape) * (1f - 0.86f.pow(step * 60f)) else target
        last = now
        dirty = false
        scene.draw(width, height, shape, (now - start) / 1e9f, live)
        egl?.show()
        if (!announced) {
          announced = true
          ready()
        }
      }
      if (live || dirty) wake()
    }
  }

  private fun task(run: () -> Unit) {
    handler.post { if (!broken) guard(run) }
  }

  private fun guard(run: () -> Unit) {
    try {
      run()
    } catch (e: Throwable) {
      Log.w("AzqmBody", "The figure cannot be drawn", e)
      broken = true
      free()
      fail(e.message ?: e.javaClass.simpleName)
    }
  }

  private fun free() {
    try {
      scene?.release()
      egl?.release()
    } catch (e: Throwable) {
      Log.w("AzqmBody", "Release", e)
    }
    scene = null
    egl = null
  }
}
