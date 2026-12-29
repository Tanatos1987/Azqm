package expo.modules.azqmbody

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Rect
import android.graphics.SurfaceTexture
import android.os.PowerManager
import android.provider.Settings
import android.view.MotionEvent
import android.view.TextureView
import android.view.ViewConfiguration
import android.view.ViewTreeObserver
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs

/**
 * The figure on Progress. It only holds what should be shown; [BodyRenderer] draws it on its own thread and lives exactly
 * as long as the surface, so a hidden tab holds no video player and no graphics memory.
 */
@SuppressLint("ViewConstructor")
class AzqmBodyView(context: Context, appContext: AppContext) : ExpoView(context, appContext), TextureView.SurfaceTextureListener, ViewTreeObserver.OnScrollChangedListener {
  var kind = "person"
  var person = "m1"
  var sex = "male"
  var shape = 0f
  var playing = false

  private val onReady by EventDispatcher()
  private val onFail by EventDispatcher()

  private val texture = TextureView(context).also {
    it.isOpaque = false
    it.surfaceTextureListener = this
    addView(it, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }
  private var renderer: BodyRenderer? = null
  private var shown = false
  private var drawn = false
  private var wasPlaying = false
  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private val density = resources.displayMetrics.density
  private var downX = 0f
  private var downY = 0f
  private var lastX = 0f
  private var turning = false

  fun update() {
    // The screen came back and the surface was never taken away: say "ready" again, the app waits for it.
    if (playing && !wasPlaying && drawn) post { onReady(emptyMap<String, Any>()) }
    wasPlaying = playing
    renderer?.show(Figure(kind, if (kind == "person") person else sex), shape, shouldRun())
  }

  /** Moves only while it can be seen and the phone allows it (battery saver, "remove animations"). */
  private fun shouldRun(): Boolean {
    if (!playing || !shown || !texture.getGlobalVisibleRect(Rect())) return false
    if (Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f) return false
    return (context.getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isPowerSaveMode != true
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    val w = r - l
    val h = b - t
    texture.measure(MeasureSpec.makeMeasureSpec(w, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY))
    texture.layout(0, 0, w, h)
    update()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnScrollChangedListener(this)
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnScrollChangedListener(this)
    super.onDetachedFromWindow()
  }

  override fun onScrollChanged() = update()

  override fun onVisibilityAggregated(isVisible: Boolean) {
    super.onVisibilityAggregated(isVisible)
    shown = isVisible
    update()
  }

  override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) {
    renderer = BodyRenderer(context, surface, width, height, ready = { post { drawn = true; onReady(emptyMap<String, Any>()) } }, fail = { reason -> post { onFail(mapOf("reason" to reason)) } })
    update()
  }

  override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {
    renderer?.resize(width, height)
  }

  override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
    val old = renderer ?: return true
    renderer = null
    drawn = false
    old.quit()
    // The renderer may be in the middle of a picture; it frees the surface itself when it is done.
    return false
  }

  override fun onSurfaceTextureUpdated(surface: SurfaceTexture) = Unit

  /** A sideways drag turns the mannequin; an up-and-down drag is left to the page. */
  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (kind == "person") return super.onTouchEvent(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        downX = event.x
        downY = event.y
        turning = false
      }
      MotionEvent.ACTION_MOVE -> {
        if (!turning && abs(event.x - downX) > slop && abs(event.x - downX) > abs(event.y - downY)) {
          turning = true
          parent?.requestDisallowInterceptTouchEvent(true)
        } else if (turning) {
          renderer?.turn((event.x - lastX) / density * 0.011f)
        }
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> if (turning) renderer?.letGo()
    }
    lastX = event.x
    return true
  }
}
