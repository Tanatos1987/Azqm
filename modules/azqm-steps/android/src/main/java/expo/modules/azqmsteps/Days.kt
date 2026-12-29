package expo.modules.azqmsteps

import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import org.json.JSONObject

/** A calendar day on this phone and the part of it to ask steps for. */
data class DaySpan(val key: String, val from: Long, val to: Long)

/** Pure rules about days, tested in DaysTest. Calendar and not java.time: the app also runs on Android 7. */
object Days {
  private const val KEEP = 400

  fun key(ms: Long, zone: TimeZone): String {
    val c = Calendar.getInstance(zone).apply { timeInMillis = ms }
    return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))
  }

  /** The day `back` days before `now`; null when all of it is before `since` (the moment everything was deleted). */
  fun span(now: Long, back: Int, zone: TimeZone, since: Long): DaySpan? {
    val c = Calendar.getInstance(zone).apply {
      timeInMillis = now
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
      add(Calendar.DAY_OF_MONTH, -back)
    }
    val start = c.timeInMillis
    c.add(Calendar.DAY_OF_MONTH, 1)
    val from = maxOf(start, since)
    val to = minOf(c.timeInMillis, now)
    return if (from < to) DaySpan(key(start, zone), from, to) else null
  }

  /** Play services forget after 10 days and may answer with less later on, so the larger number stays. */
  fun merge(old: Map<String, Int>, new: Map<String, Int>): Map<String, Int> {
    val all = java.util.TreeMap(old)
    for ((day, n) in new) if (n > 0 || day in all) all[day] = maxOf(n, all[day] ?: 0)
    while (all.size > KEEP) all.pollFirstEntry()
    return all
  }

  fun json(days: Map<String, Int>): String = JSONObject(days).toString()

  fun parse(json: String?): Map<String, Int> = try {
    val o = JSONObject(json ?: "{}")
    o.keys().asSequence().associateWith { o.getInt(it) }
  } catch (e: org.json.JSONException) {
    emptyMap()
  }
}
