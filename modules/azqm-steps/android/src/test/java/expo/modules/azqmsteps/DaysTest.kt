package expo.modules.azqmsteps

import java.util.Calendar
import java.util.TimeZone
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DaysTest {
  private val sofia = TimeZone.getTimeZone("Europe/Sofia")
  private val hour = 3600_000L

  private fun at(y: Int, m: Int, d: Int, h: Int, min: Int = 0) =
    Calendar.getInstance(sofia).apply { clear(); set(y, m - 1, d, h, min) }.timeInMillis

  @Test fun `today goes from midnight to now`() {
    val now = at(2026, 12, 29, 19, 30)
    val day = Days.span(now, 0, sofia, 0)!!
    assertEquals("2026-12-29", day.key)
    assertEquals(at(2026, 12, 29, 0), day.from)
    assertEquals(now, day.to)
  }

  @Test fun `an earlier day is whole, also over New Year`() {
    val day = Days.span(at(2027, 1, 1, 8), 1, sofia, 0)!!
    assertEquals("2026-12-31", day.key)
    assertEquals(24 * hour, day.to - day.from)
  }

  @Test fun `days of the clock change have 23 and 25 hours`() {
    val spring = Days.span(at(2026, 3, 30, 12), 1, sofia, 0)!!
    assertEquals("2026-03-29", spring.key)
    assertEquals(23 * hour, spring.to - spring.from)
    val autumn = Days.span(at(2026, 10, 26, 12), 1, sofia, 0)!!
    assertEquals("2026-10-25", autumn.key)
    assertEquals(25 * hour, autumn.to - autumn.from)
  }

  @Test fun `nothing from before everything was deleted`() {
    val now = at(2026, 12, 29, 19, 30)
    val deleted = at(2026, 12, 29, 12)
    assertNull(Days.span(now, 1, sofia, deleted))
    assertEquals(deleted, Days.span(now, 0, sofia, deleted)!!.from)
  }

  @Test fun `the larger number of a day stays`() {
    val merged = Days.merge(mapOf("2026-12-28" to 9000, "2026-12-29" to 100), mapOf("2026-12-28" to 0, "2026-12-29" to 250))
    assertEquals(mapOf("2026-12-28" to 9000, "2026-12-29" to 250), merged)
  }

  @Test fun `only the last 400 days are kept`() {
    val old = (1..450).associate { "2025-%05d".format(it) to it }
    val merged = Days.merge(old, mapOf("2026-01-01" to 5))
    assertEquals(400, merged.size)
    assertEquals(5, merged["2026-01-01"])
    assertNull(merged["2025-00001"])
  }

  @Test fun `a damaged store reads as empty`() {
    assertEquals(emptyMap<String, Int>(), Days.parse("{oops"))
    assertEquals(emptyMap<String, Int>(), Days.parse(null))
    assertEquals(mapOf("2026-12-29" to 7), Days.parse(Days.json(mapOf("2026-12-29" to 7))))
  }
}
