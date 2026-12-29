package expo.modules.azqmsteps

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The same numbers as src/utils/movement.test.ts and src/utils/widgetState.test.ts. */
class WidgetMathTest {
  // Woman, 35, 168 cm, 71 kg, lightly active; goal 2000, eaten 1367; 35 min of easy cycling.
  private val json = """{"date":"2026-12-29","steps":8420,"pro":true,"goal":2000,"stepGoal":10000,"kcalPerStep":0.027160056,
    "stepsTaken":0,"activityKcal":199,"included":330.68,"addPlus":true,"eaten":1367,"noCalories":false,"stepsOn":true,
    "group":" ","groupFrom":5,"links":{"home":"azqm:///"},"text":{"steps":"крачки"}}"""
  private val state = WidgetState.parse(json)!!

  @Test fun `the approved example`() {
    val n = WidgetMath.numbers(state, 8420, "2026-12-29")
    assertEquals(8420, n.steps)
    assertEquals(428, n.burned)
    assertEquals(730, n.left)
    assertEquals(0.842f, n.progress, 0.0001f)
  }

  @Test fun `after midnight yesterday's activities and food are gone`() {
    val n = WidgetMath.numbers(state, 0, "2026-12-30")
    assertEquals(0, n.steps)
    assertEquals(0, n.burned)
    assertEquals(2000, n.left)
  }

  @Test fun `new steps raise the calories without opening the app`() {
    val n = WidgetMath.numbers(state, 12000, "2026-12-29")
    assertEquals(326 + 199, n.burned)
    assertEquals(2000 + 194 - 1367, n.left)
    assertEquals(1f, n.progress, 0f)
  }

  @Test fun `the app may know more steps than the phone, after a restored backup`() {
    assertEquals(8420, WidgetMath.numbers(state, 100, "2026-12-29").steps)
  }

  @Test fun `steps of a walk are counted once and never below zero`() {
    assertEquals(199, WidgetMath.numbers(state.copy(stepsTaken = 20000), 8420, "2026-12-29").burned)
  }

  @Test fun `movement switched off in the goal, and a diet without calories`() {
    assertEquals(633, WidgetMath.numbers(state.copy(addPlus = false), 8420, "2026-12-29").left)
    assertNull(WidgetMath.numbers(state.copy(noCalories = true), 8420, "2026-12-29").left)
  }

  @Test fun `resting never takes calories away`() {
    assertEquals(633, WidgetMath.numbers(state.copy(steps = 0, activityKcal = 0), 0, "2026-12-29").left)
  }

  @Test fun `numbers are written like in the app`() {
    assertEquals("8420", state.number(8420))
    assertEquals("12 345", state.number(12345))
    assertEquals("1,234,567", state.copy(group = ",", groupFrom = 4).number(1234567))
  }

  @Test fun `missing or damaged state`() {
    assertNull(WidgetState.parse(null))
    assertNull(WidgetState.parse("{"))
    assertNull(WidgetState.parse("{}"))
  }
}
