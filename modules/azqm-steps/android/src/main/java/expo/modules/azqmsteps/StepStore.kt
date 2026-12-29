package expo.modules.azqmsteps

import android.content.Context
import java.util.TimeZone

/** What the module remembers on the phone. */
class StepStore(context: Context) {
  private val prefs = context.applicationContext.getSharedPreferences("azqm_steps", Context.MODE_PRIVATE)

  /** steps are being counted */
  var on: Boolean
    get() = prefs.getBoolean("on", false)
    set(v) = prefs.edit().putBoolean("on", v).apply()

  /** nothing from before this moment is read (everything was deleted then) */
  var since: Long
    get() = prefs.getLong("since", 0)
    set(v) = prefs.edit().putLong("since", v).apply()

  /** JSON for the widgets */
  var widget: String?
    get() = prefs.getString("widget", null)
    set(v) = prefs.edit().putString("widget", v).apply()

  val days: Map<String, Int> get() = Days.parse(prefs.getString("days", null))

  fun add(new: Map<String, Int>): Map<String, Int> = synchronized(LOCK) {
    Days.merge(days, new).also { prefs.edit().putString("days", Days.json(it)).commit() }
  }

  fun forget(now: Long) = synchronized(LOCK) {
    prefs.edit().remove("days").putLong("since", now).commit()
  }

  fun today(): Int = days[Days.key(System.currentTimeMillis(), TimeZone.getDefault())] ?: 0

  private companion object {
    val LOCK = Any()
  }
}
