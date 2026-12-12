package io.github.akrishna87.daybook

import io.github.akrishna87.daybook.model.Dates
import io.github.akrishna87.daybook.model.DueTone
import io.github.akrishna87.daybook.model.Repeat
import io.github.akrishna87.daybook.model.Task
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.util.Locale

class DatesTest {
    private val today = LocalDate.of(2026, 10, 3) // a Saturday
    private val now = LocalDateTime.of(today, LocalTime.of(15, 36))

    @Test
    fun dayLabels() {
        assertEquals("Today", Dates.dayLabel(today, today, Locale.ENGLISH))
        assertEquals("Tomorrow", Dates.dayLabel(today.plusDays(1), today, Locale.ENGLISH))
        assertEquals("Yesterday", Dates.dayLabel(today.minusDays(1), today, Locale.ENGLISH))
        assertEquals("Wednesday", Dates.dayLabel(today.plusDays(4), today, Locale.ENGLISH))
        assertEquals("20 Oct", Dates.dayLabel(LocalDate.of(2026, 10, 20), today, Locale.ENGLISH))
        assertEquals("5 Jan 2027", Dates.dayLabel(LocalDate.of(2027, 1, 5), today, Locale.ENGLISH))
        assertEquals("Today · Sat 3 Oct", Dates.dayHeading(today, today, Locale.ENGLISH))
    }

    @Test
    fun dueLabelsIncludeTheTime() {
        val t = Task(title = "x", due = today, time = LocalTime.of(9, 0))
        assertEquals("Today 09:00", Dates.dueLabel(t, today, true, Locale.ENGLISH))
        assertEquals("Today 9:00 AM", Dates.dueLabel(t, today, false, Locale.ENGLISH))
        assertNull(Dates.dueLabel(Task(title = "x"), today, true))
    }

    @Test
    fun overdueAndTones() {
        assertTrue(Dates.isOverdue(Task(title = "x", due = today.minusDays(1)), now))
        assertTrue(Dates.isOverdue(Task(title = "x", due = today, time = LocalTime.of(9, 0)), now))
        assertFalse(Dates.isOverdue(Task(title = "x", due = today), now))
        assertFalse(Dates.isOverdue(Task(title = "x", due = today.minusDays(1), done = true), now))
        assertEquals(DueTone.TODAY, Dates.tone(Task(title = "x", due = today), now))
        assertEquals(DueTone.TOMORROW, Dates.tone(Task(title = "x", due = today.plusDays(1)), now))
        assertEquals(DueTone.THIS_WEEK, Dates.tone(Task(title = "x", due = today.plusDays(5)), now))
        assertEquals(DueTone.LATER, Dates.tone(Task(title = "x", due = today.plusDays(9)), now))
    }

    @Test
    fun repeatingTasksMoveOn() {
        assertEquals(today.plusDays(1), Dates.nextDue(today, Repeat.DAILY, today))
        // An overdue daily task comes back today, not in the past.
        assertEquals(today, Dates.nextDue(today.minusDays(3), Repeat.DAILY, today))
        // Friday's weekday task skips the weekend.
        assertEquals(LocalDate.of(2026, 10, 5), Dates.nextDue(LocalDate.of(2026, 10, 2), Repeat.WEEKDAYS, LocalDate.of(2026, 10, 2)))
        assertEquals(today.plusWeeks(1), Dates.nextDue(today, Repeat.WEEKLY, today))
        assertEquals(LocalDate.of(2026, 2, 28), Dates.nextDue(LocalDate.of(2026, 1, 31), Repeat.MONTHLY, LocalDate.of(2026, 1, 31)))
        assertEquals(LocalDate.of(2027, 10, 3), Dates.nextDue(today, Repeat.YEARLY, today))
    }

    @Test
    fun ordering() {
        val a = Task(title = "undated p1", priority = 1, createdAt = 1)
        val b = Task(title = "today untimed p4", due = today, createdAt = 2)
        val c = Task(title = "today 9am", due = today, time = LocalTime.of(9, 0), createdAt = 3)
        val d = Task(title = "today untimed p1", due = today, priority = 1, createdAt = 4)
        val e = Task(title = "yesterday", due = today.minusDays(1), createdAt = 5)
        assertEquals(listOf("yesterday", "today 9am", "today untimed p1", "today untimed p4", "undated p1"), listOf(a, b, c, d, e).sortedWith(Dates.taskOrder).map { it.title })
        assertEquals(listOf("yesterday"), Dates.overdue(listOf(a, b, c, d, e), today).map { it.title })
        assertEquals(3, Dates.dueOn(listOf(a, b, c, d, e), today).size)
    }

    @Test
    fun weeks() {
        assertEquals(LocalDate.of(2026, 9, 28), Dates.startOfWeek(today, DayOfWeek.MONDAY))
        assertEquals(LocalDate.of(2026, 9, 27), Dates.startOfWeek(today, DayOfWeek.SUNDAY))
        val grid = Dates.monthGrid(java.time.YearMonth.of(2026, 10), DayOfWeek.MONDAY)
        assertEquals(1, grid[0][3]?.dayOfMonth)
    }

    @Test
    fun reminders() {
        assertEquals(LocalDateTime.of(today, LocalTime.of(9, 0)), Dates.reminderAt(Task(title = "x", due = today, time = LocalTime.of(9, 0))))
        assertNull(Dates.reminderAt(Task(title = "x", due = today)))
        assertNull(Dates.reminderAt(Task(title = "x", due = today, time = LocalTime.of(9, 0), reminder = false)))
        assertNull(Dates.reminderAt(Task(title = "x", due = today, time = LocalTime.of(9, 0), done = true)))
    }
}

class RepeatCalendarTest {
    private val today = LocalDate.of(2026, 10, 3)

    @Test
    fun occurrencesOfRepeatingTasks() {
        val daily = Task(title = "Stretch", due = today, repeat = Repeat.DAILY)
        assertEquals(5, Dates.occurrences(daily, today, today.plusDays(5)).size)
        val monthly = Task(title = "Rent", due = LocalDate.of(2026, 1, 31), repeat = Repeat.MONTHLY)
        // Counted from the original date: the 31st, or the last day of a shorter month.
        assertEquals(
            listOf(LocalDate.of(2026, 10, 31), LocalDate.of(2026, 11, 30), LocalDate.of(2026, 12, 31)),
            Dates.occurrences(monthly, today, LocalDate.of(2027, 1, 1)),
        )
        val weekdays = Task(title = "Standup", due = LocalDate.of(2026, 10, 2), repeat = Repeat.WEEKDAYS)
        assertEquals(
            listOf(LocalDate.of(2026, 10, 2), LocalDate.of(2026, 10, 5), LocalDate.of(2026, 10, 6)),
            Dates.occurrences(weekdays, LocalDate.of(2026, 10, 1), LocalDate.of(2026, 10, 7)),
        )
        assertEquals(emptyList<LocalDate>(), Dates.occurrences(daily.copy(done = true), today, today.plusDays(5)))
        assertEquals(listOf(today), Dates.occurrences(Task(title = "once", due = today), today, today.plusDays(5)))
    }

    @Test
    fun calendarShowsLaterRepeats() {
        val weekly = Task(title = "Bins", due = today.plusDays(1), repeat = Repeat.WEEKLY)
        val once = Task(title = "Dentist", due = today.plusDays(1))
        val cal = Dates.calendar(listOf(weekly, once), today, today.plusDays(15), today)
        assertEquals(listOf("Bins", "Dentist"), cal[today.plusDays(1)]?.map { it.task.title })
        assertEquals(false, cal[today.plusDays(1)]?.first()?.projected)
        assertEquals(true, cal[today.plusDays(8)]?.single()?.projected)
        assertEquals(true, cal[today.plusDays(15 - 1)]?.isEmpty() ?: true)
        assertEquals(setOf(today.plusDays(1), today.plusDays(8)), cal.keys)
    }

    @Test
    fun overdueRepeatsStartAfterToday() {
        // An overdue daily task is in the Overdue section, and repeats again from tomorrow.
        val daily = Task(title = "Stretch", due = today.minusDays(2), repeat = Repeat.DAILY)
        val cal = Dates.calendar(listOf(daily), today.minusDays(5), today.plusDays(3), today)
        assertEquals(setOf(today.plusDays(1), today.plusDays(2)), cal.keys)
    }
}

class SeriesTest {
    private val today = LocalDate.of(2026, 10, 3)

    @Test
    fun countsAndLabels() {
        val weekly = Task(title = "Bins", due = today.plusWeeks(1), repeat = Repeat.WEEKLY, repeatStart = today, repeatEnd = today.plusWeeks(5))
        assertEquals("Week 2 of 6", Dates.seriesLabel(weekly, weekly.due!!))
        assertEquals("Week 6 of 6", Dates.seriesLabel(weekly, today.plusWeeks(5)))
        assertNull(Dates.seriesLabel(weekly, today.plusDays(3)))
        assertEquals(6, Dates.occurrenceCount(weekly))
        val daily = Task(title = "Stretch", due = today, repeat = Repeat.DAILY)
        assertEquals("Day 1", Dates.seriesLabel(daily, today))
        assertEquals("Day 3", Dates.seriesLabel(daily, today.plusDays(2)))
        assertEquals("Month 2", Dates.seriesLabel(Task(title = "Rent", due = today, repeat = Repeat.MONTHLY, repeatStart = today.minusMonths(1)), today))
    }

    @Test
    fun theSeriesStopsAtItsEndDate() {
        val weekly = Task(title = "Bins", due = today, repeat = Repeat.WEEKLY, repeatStart = today, repeatEnd = today.plusWeeks(1))
        assertEquals(today.plusWeeks(1), Dates.nextOccurrence(weekly, today))
        assertNull(Dates.nextOccurrence(weekly.copy(due = today.plusWeeks(1)), today))
        assertEquals(listOf(today, today.plusWeeks(1)), Dates.occurrences(weekly, today, today.plusWeeks(10)))
    }

    @Test
    fun monthlyRepeatsKeepTheirDayAfterShortMonths() {
        val rent = Task(title = "Rent", due = LocalDate.of(2026, 2, 28), repeat = Repeat.MONTHLY, repeatStart = LocalDate.of(2026, 1, 31))
        assertEquals(LocalDate.of(2026, 3, 31), Dates.nextOccurrence(rent, LocalDate.of(2026, 2, 28)))
        val cal = Dates.calendar(listOf(rent), LocalDate.of(2026, 2, 1), LocalDate.of(2026, 5, 1), LocalDate.of(2026, 2, 1))
        assertEquals(setOf(LocalDate.of(2026, 2, 28), LocalDate.of(2026, 3, 31), LocalDate.of(2026, 4, 30)), cal.keys)
    }
}

class SeriesFixesTest {
    private val today = LocalDate.of(2026, 10, 3) // a Saturday

    @Test
    fun aRepeatMovedOffItsRhythmStillShows() {
        // Weekly from Monday 5 Oct, but this week's was moved to Wednesday 7 Oct by hand.
        val bins = Task(title = "Bins", due = LocalDate.of(2026, 10, 7), repeat = Repeat.WEEKLY, repeatStart = LocalDate.of(2026, 10, 5))
        val cal = Dates.calendar(listOf(bins), today, today.plusDays(14), today)
        assertEquals(false, cal[LocalDate.of(2026, 10, 7)]?.single()?.projected)
        assertEquals(true, cal[LocalDate.of(2026, 10, 12)]?.single()?.projected)
        assertNull(cal[LocalDate.of(2026, 10, 5)])
    }

    @Test
    fun movingARepeatMovesTheSeries() {
        val bins = Task(title = "Bins", due = LocalDate.of(2026, 10, 5), repeat = Repeat.WEEKLY, repeatStart = LocalDate.of(2026, 9, 28), repeatEnd = LocalDate.of(2026, 10, 26))
        val moved = Dates.moveSeries(bins, LocalDate.of(2026, 10, 7))
        assertEquals(LocalDate.of(2026, 9, 30), moved.repeatStart)
        assertEquals(LocalDate.of(2026, 10, 28), moved.repeatEnd)
        assertEquals(LocalDate.of(2026, 10, 14), Dates.nextOccurrence(moved, today))
        assertEquals("Week 2 of 5", Dates.seriesLabel(moved, LocalDate.of(2026, 10, 7)))
        // A task that doesn't repeat just gets the new date.
        assertEquals(LocalDate.of(2026, 10, 9), Dates.moveSeries(Task(title = "x", due = today), LocalDate.of(2026, 10, 9)).due)
    }

    @Test
    fun recordsKeepTheirSeries() {
        val record = Task(title = "Stretch", done = true, occurrenceLabel = "Day 1", seriesId = "s1")
        val back = io.github.akrishna87.daybook.model.Task.fromJson(org.json.JSONObject(record.toJson().toString()))
        assertEquals(record, back)
    }
}
