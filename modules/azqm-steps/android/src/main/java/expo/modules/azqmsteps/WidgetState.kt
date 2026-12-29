package expo.modules.azqmsteps

import kotlin.math.max
import org.json.JSONException
import org.json.JSONObject

/** What the app writes for the widgets (src/utils/widgetState.ts). Texts come from the app, in its language. */
data class WidgetState(
  val date: String,
  val steps: Int,
  val pro: Boolean,
  val goal: Int,
  val stepGoal: Int,
  val kcalPerStep: Double,
  val stepsTaken: Int,
  val activityKcal: Int,
  val included: Double,
  val addPlus: Boolean,
  val eaten: Int,
  val noCalories: Boolean,
  val stepsOn: Boolean,
  val group: String,
  val groupFrom: Int,
  val links: Map<String, String>,
  val text: Map<String, String>
) {
  fun number(n: Int): String {
    val digits = n.toString()
    return if (digits.length < groupFrom) digits else digits.reversed().chunked(3).joinToString(group.reversed()).reversed()
  }

  companion object {
    fun parse(json: String?): WidgetState? = try {
      val o = JSONObject(json ?: "")
      WidgetState(
        date = o.getString("date"),
        steps = o.getInt("steps"),
        pro = o.getBoolean("pro"),
        goal = o.getInt("goal"),
        stepGoal = o.getInt("stepGoal"),
        kcalPerStep = o.getDouble("kcalPerStep"),
        stepsTaken = o.getInt("stepsTaken"),
        activityKcal = o.getInt("activityKcal"),
        included = o.getDouble("included"),
        addPlus = o.getBoolean("addPlus"),
        eaten = o.getInt("eaten"),
        noCalories = o.getBoolean("noCalories"),
        stepsOn = o.getBoolean("stepsOn"),
        group = o.getString("group"),
        groupFrom = o.getInt("groupFrom"),
        links = strings(o.getJSONObject("links")),
        text = strings(o.getJSONObject("text"))
      )
    } catch (e: JSONException) {
      null
    }

    private fun strings(o: JSONObject) = o.keys().asSequence().associateWith { o.getString(it) }
  }
}

/** `left` is null for a diet without calories; below zero means over the goal. */
data class Numbers(val steps: Int, val burned: Int, val left: Int?, val progress: Float)

object WidgetMath {
  /**
   * The same rules as dayMovement() in src/utils/movement.ts, with fresh steps. A state from an earlier day keeps only the
   * goals: yesterday's food and activities are not today's.
   */
  fun numbers(s: WidgetState, phoneSteps: Int, today: String): Numbers {
    val sameDay = s.date == today
    val steps = if (sameDay) max(phoneSteps, s.steps) else phoneSteps
    val taken = if (sameDay) s.stepsTaken else 0
    val burned = Math.round(max(steps - taken, 0) * s.kcalPerStep).toInt() + if (sameDay) s.activityKcal else 0
    val plus = if (s.addPlus) max(0L, Math.round(burned - s.included)).toInt() else 0
    val eaten = if (sameDay) s.eaten else 0
    return Numbers(
      steps = steps,
      burned = burned,
      left = if (s.noCalories) null else s.goal + plus - eaten,
      progress = if (s.stepGoal > 0) (steps.toFloat() / s.stepGoal).coerceIn(0f, 1f) else 0f
    )
  }
}
