import type { CalEvent, EventFields, EventException, Task } from '../data/types'
import { addDays, diffDays, todayKey, type DateKey } from '../lib/dates'
import { afterDoneNext, nextAfter, occurrences, type Repeat } from './repeat'

/**
 * The rules for changing repeating events and tasks, as plain functions over record
 * data. Each returns what to write; the caller saves it.
 */

export type Scope = 'this' | 'future'

const FIELDS: (keyof EventFields)[] = ['title', 'allDay', 'start', 'startTime', 'end', 'endTime', 'location', 'notes', 'url', 'travel']

/** Changes to one date of a repeating event: only the fields that differ from the series. */
export function changeOne(e: CalEvent, occDate: DateKey, next: EventFields): Partial<CalEvent> {
  const span = diffDays(e.start, e.end)
  const series: EventFields = { ...e, start: occDate, end: addDays(occDate, span) }
  const change: EventException = {}
  for (const f of FIELDS) {
    if (next[f] === series[f] || (next[f] === undefined && !series[f])) continue
    // JSON drops undefined, so a cleared field is kept as an empty value.
    ;(change as Record<string, unknown>)[f] = next[f] ?? (f === 'travel' ? 0 : '')
  }
  const exceptions = { ...e.exceptions }
  if (Object.keys(change).length) exceptions[occDate] = change
  else delete exceptions[occDate]
  return { exceptions }
}

/** Ends a series the day before occDate, keeping only the dates before it. */
export function endBefore(e: CalEvent, occDate: DateKey): Partial<CalEvent> {
  const repeat: Repeat = { ...e.repeat!, until: addDays(occDate, -1) }
  delete repeat.count
  const exceptions = Object.fromEntries(Object.entries(e.exceptions ?? {}).filter(([d]) => d < occDate))
  return { repeat, exceptions }
}

/**
 * "Save for future events": the old series stops before this date and a new one starts
 * here with the changes. Returns null when occDate is the first date (change everything).
 */
export function splitFuture(
  e: CalEvent,
  occDate: DateKey,
  next: EventFields,
  repeat: Repeat | undefined,
): { old: Partial<CalEvent>; fresh: CalEvent } | null {
  if (occDate <= e.start) return null
  let rule = repeat ? { ...repeat } : undefined
  if (rule && e.repeat?.count) {
    // Carry over how many are left.
    const done = occurrences(e.start, e.repeat, e.start, addDays(occDate, -1)).length
    rule = { ...rule, count: Math.max(1, e.repeat.count - done) }
  }
  // One-off changes after this date stay only where the new series still has a date.
  const exceptions = Object.fromEntries(
    Object.entries(e.exceptions ?? {}).filter(([d]) => d > occDate && rule && occurrences(next.start, rule, d, d).length),
  )
  return {
    old: endBefore(e, occDate),
    fresh: { ...next, repeat: rule, exceptions: rule ? exceptions : undefined, calendar: e.calendar, createdAt: Date.now() },
  }
}

/** Deleting one date, or that date and all after it. Null means delete the whole record. */
export function deleteFrom(e: CalEvent, occDate: DateKey, scope: Scope): Partial<CalEvent> | null {
  if (!e.repeat) return null
  if (scope === 'future') return occDate <= e.start ? null : endBefore(e, occDate)
  return { exceptions: { ...e.exceptions, [occDate]: { deleted: true } } }
}

/**
 * Ticking a repeating task, like Reminders: a done copy stays for the record and the
 * task moves to its next date. Returns the copy and the change, or null when it's simply done.
 */
export function completeRepeating(t: Task, today = todayKey()): { copy: Task; next: Partial<Task> } | null {
  if (!t.repeat || !t.date) return null
  // An overdue task skips the dates already missed and moves past today.
  const after = t.date < today ? today : t.date
  const next = t.repeat.afterDone ? afterDoneNext(t.repeat, today) : nextAfter(t.date, t.repeat, after)
  if (!next || (t.repeat.until && next > t.repeat.until)) return null
  let repeat = t.repeat
  if (t.repeat.count) {
    const used = t.repeat.afterDone ? 1 : occurrences(t.date, t.repeat, t.date, addDays(next, -1)).length
    if (t.repeat.count - used < 1) return null
    repeat = { ...t.repeat, count: t.repeat.count - used }
  }
  const copy: Task = { ...t, done: true, doneAt: Date.now(), repeat: undefined, createdAt: Date.now() }
  return { copy, next: { date: next, repeat } }
}
