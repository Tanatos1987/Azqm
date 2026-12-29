package expo.modules.azqmsteps

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import java.util.TimeZone
import kotlin.math.abs

/** Small (free): the ring of steps, the steps and the burned calories. */
class StepsWidgetSmall : StepsWidget()

/** Big (Azqm Pro): also the calories left for today and the buttons for food and activity. */
class StepsWidgetBig : StepsWidget()

abstract class StepsWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    ids.forEach { Widgets.draw(context, manager, it, this is StepsWidgetBig) }
    StepWorker.now(context)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    Widgets.draw(context, manager, id, this is StepsWidgetBig)
  }

  override fun onEnabled(context: Context) = StepWorker.plan(context)

  override fun onDisabled(context: Context) = StepWorker.plan(context)
}

object Widgets {
  private const val GREEN = 0xFF4ADE80.toInt()
  private const val BLUE = 0xFF7DD3FC.toInt()
  private const val ORANGE = 0xFFFB923C.toInt()
  private const val TRACK = 0x24FFFFFF

  /** below this height the big one has no room for its buttons */
  private const val BUTTONS_FROM_DP = 145

  private fun ids(context: Context, widget: Class<*>) = AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, widget))

  fun placed(context: Context) = ids(context, StepsWidgetSmall::class.java).isNotEmpty() || ids(context, StepsWidgetBig::class.java).isNotEmpty()

  fun refresh(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    ids(context, StepsWidgetSmall::class.java).forEach { draw(context, manager, it, false) }
    ids(context, StepsWidgetBig::class.java).forEach { draw(context, manager, it, true) }
  }

  fun draw(context: Context, manager: AppWidgetManager, id: Int, big: Boolean) {
    val store = StepStore(context)
    val state = WidgetState.parse(store.widget)
    val views = RemoteViews(context.packageName, if (big) R.layout.azqm_widget_big else R.layout.azqm_widget_small)
    views.setOnClickPendingIntent(R.id.azqm_root, open(context, state?.links?.get("home"), 0))
    if (state != null) {
      val numbers = WidgetMath.numbers(state, store.today(), Days.key(System.currentTimeMillis(), TimeZone.getDefault()))
      if (!big) small(views, state, numbers)
      else if (!state.pro) locked(context, views, state)
      else big(context, views, state, numbers, manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 200))
    }
    manager.updateAppWidget(id, views)
  }

  private fun WidgetState.word(key: String) = text[key] ?: ""

  private fun small(views: RemoteViews, s: WidgetState, n: Numbers) {
    views.setImageViewBitmap(R.id.azqm_ring, ring(if (s.stepsOn) n.progress else 0f))
    val numbers = if (s.stepsOn) View.VISIBLE else View.GONE
    views.setViewVisibility(R.id.azqm_steps, numbers)
    views.setViewVisibility(R.id.azqm_kcal, numbers)
    views.setViewVisibility(R.id.azqm_message, if (s.stepsOn) View.GONE else View.VISIBLE)
    views.setTextViewText(R.id.azqm_steps, s.number(n.steps))
    views.setTextViewText(R.id.azqm_kcal, "${s.number(n.burned)} ${s.word("kcal")}")
    views.setTextViewText(R.id.azqm_message, s.word("stepsOff"))
  }

  private fun locked(context: Context, views: RemoteViews, s: WidgetState) {
    views.setTextViewText(R.id.azqm_message, "🔒 ${s.word("pro")}")
    views.setOnClickPendingIntent(R.id.azqm_root, open(context, s.links["pro"], 1))
  }

  private fun big(context: Context, views: RemoteViews, s: WidgetState, n: Numbers, heightDp: Int) {
    views.setViewVisibility(R.id.azqm_message, View.GONE)
    views.setViewVisibility(R.id.azqm_numbers, View.VISIBLE)
    views.setViewVisibility(R.id.azqm_buttons, if (heightDp >= BUTTONS_FROM_DP) View.VISIBLE else View.GONE)
    views.setImageViewBitmap(R.id.azqm_ring, ring(if (s.stepsOn) n.progress else 0f))
    views.setTextViewText(R.id.azqm_steps, if (s.stepsOn) s.number(n.steps) else "—")
    views.setTextViewText(R.id.azqm_steps_word, s.word("steps"))
    views.setTextViewText(R.id.azqm_burned, "${s.number(n.burned)} ${s.word("kcal")}")
    views.setTextViewText(R.id.azqm_burned_word, s.word("burned"))
    if (n.left == null) {
      views.setViewVisibility(R.id.azqm_left_box, View.GONE)
    } else {
      views.setTextViewText(R.id.azqm_left, "${s.number(abs(n.left))} ${s.word("kcal")}")
      views.setTextColor(R.id.azqm_left, if (n.left >= 0) BLUE else ORANGE)
      views.setTextViewText(R.id.azqm_left_word, s.word(if (n.left >= 0) "left" else "over"))
    }
    views.setTextViewText(R.id.azqm_food_word, s.word("food"))
    views.setTextViewText(R.id.azqm_activity_word, s.word("activity"))
    views.setOnClickPendingIntent(R.id.azqm_food, open(context, s.links["food"], 2))
    views.setOnClickPendingIntent(R.id.azqm_activity, open(context, s.links["activity"], 3))
  }

  /** Opens a screen of the app by its link, or just the app. */
  private fun open(context: Context, link: String?, code: Int): PendingIntent {
    val intent = if (link != null) {
      Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(context.packageName)
    } else {
      context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    }
    return PendingIntent.getActivity(context, code, intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun ring(progress: Float): Bitmap {
    val size = 320
    val width = 30f
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = width
      strokeCap = Paint.Cap.ROUND
      color = TRACK
    }
    val edge = width / 2 + 1
    canvas.drawOval(edge, edge, size - edge, size - edge, paint)
    if (progress > 0.002f) {
      paint.color = GREEN
      canvas.drawArc(edge, edge, size - edge, size - edge, -90f, 360f * progress, false, paint)
    }
    return bitmap
  }
}
