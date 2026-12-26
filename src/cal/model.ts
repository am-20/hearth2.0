import type { Rec } from '../data/types'
import type { CalEvent, EventFields, Task } from '../data/types'
import type { Records } from '../data/merge'
import { addDays, diffDays, toMin, todayKey, type DateKey } from '../lib/dates'
import { occurrences } from './repeat'
import { sphereOf, type SphereId } from '../data/spheres'

/** One appearance of an event or task in the calendar. */
export interface Occ {
  /** Unique per appearance */
  key: string
  recId: string
  kind: 'event' | 'task'
  /** For repeating events: the date this one would be on, which names it. */
  occDate: DateKey
  repeating: boolean
  title: string
  allDay: boolean
  start: DateKey
  end: DateKey
  /** Minutes after midnight on `start` / `end`; absent for all-day items */
  startMin?: number
  endMin?: number
  location?: string
  travel?: number
  done?: boolean
  overdue?: boolean
  /** Its sphere of life, which gives it its color. */
  sphere: SphereId | null
}

/** How long a task with a time takes up in the day view. */
export const TASK_MINUTES = 30

const fieldsOf = (e: CalEvent): EventFields => ({
  title: e.title,
  allDay: e.allDay,
  start: e.start,
  startTime: e.startTime,
  end: e.end,
  endTime: e.endTime,
  location: e.location,
  notes: e.notes,
  url: e.url,
  travel: e.travel,
})

/** The fields of one date of an event, with that date's own changes applied. */
export function eventOn(e: CalEvent, occDate: DateKey): EventFields {
  const span = diffDays(e.start, e.end)
  const base = { ...fieldsOf(e), start: occDate, end: addDays(occDate, span) }
  const change = e.exceptions?.[occDate]
  if (!change) return base
  const { deleted: _deleted, ...rest } = change
  return { ...base, ...rest }
}

function occOfEvent(rec: Rec<CalEvent>, occDate: DateKey): Occ | null {
  const e = rec.data
  if (e.exceptions?.[occDate]?.deleted) return null
  const f = eventOn(e, occDate)
  const timed = !f.allDay && f.startTime && f.endTime
  return {
    key: `${rec.id}@${occDate}`,
    recId: rec.id,
    kind: 'event',
    occDate,
    repeating: Boolean(e.repeat),
    title: f.title,
    allDay: !timed,
    start: f.start,
    end: f.end,
    startMin: timed ? toMin(f.startTime!) : undefined,
    endMin: timed ? toMin(f.endTime!) : undefined,
    location: f.location,
    travel: timed ? f.travel : undefined,
    sphere: sphereOf({ title: f.title, calendar: e.calendar, sphere: e.sphere }),
  }
}

/** Events and dated tasks that touch the days from…to. */
export function expand(records: Records, from: DateKey, to: DateKey, today = todayKey()): Occ[] {
  const out: Occ[] = []
  for (const rec of Object.values(records)) {
    if (rec.deleted) continue
    if (rec.kind === 'event') {
      const r = rec as unknown as Rec<CalEvent>
      const span = Math.max(0, diffDays(r.data.start, r.data.end))
      // Start a little early so events that began before `from` and run into it show too.
      const dates = occurrences(r.data.start, r.data.repeat, addDays(from, -span - 1), to)
      for (const d of dates) {
        const o = occOfEvent(r, d)
        if (o && o.end >= from && o.start <= to) out.push(o)
      }
      // A single date moved from outside this range into it.
      for (const [d, ex] of Object.entries(r.data.exceptions ?? {})) {
        if (ex.deleted || (!ex.start && !ex.end) || dates.includes(d)) continue
        if (!occurrences(r.data.start, r.data.repeat, d, d).length) continue
        const o = occOfEvent(r, d)
        if (o && o.end >= from && o.start <= to) out.push(o)
      }
    } else if (rec.kind === 'task') {
      const t = (rec as unknown as Rec<Task>).data
      if (!t.date) continue
      // Like Reminders: a task that's overdue and not done shows on today.
      const overdue = !t.done && t.date < today
      const day = overdue ? today : t.date
      if (day < from || day > to) continue
      const startMin = t.time && !overdue ? toMin(t.time) : undefined
      out.push({
        key: rec.id,
        recId: rec.id,
        kind: 'task',
        occDate: t.date,
        repeating: Boolean(t.repeat),
        title: t.title,
        allDay: startMin === undefined,
        start: day,
        end: day,
        startMin,
        endMin: startMin === undefined ? undefined : Math.min(24 * 60, startMin + TASK_MINUTES),
        done: t.done,
        overdue,
        sphere: sphereOf(t),
      })
    }
  }
  return out.sort(
    (a, b) =>
      a.start.localeCompare(b.start) ||
      Number(b.allDay) - Number(a.allDay) ||
      (a.startMin ?? 0) - (b.startMin ?? 0) ||
      a.title.localeCompare(b.title),
  )
}

/** The part of an item that falls on one day, in minutes. Null for all-day items. */
export function segmentOn(o: Occ, day: DateKey): { from: number; to: number } | null {
  if (o.allDay || o.startMin === undefined || o.endMin === undefined) return null
  if (day < o.start || day > o.end) return null
  const from = day === o.start ? o.startMin : 0
  let to = day === o.end ? o.endMin : 24 * 60
  if (o.start === o.end && to <= from) to = Math.min(24 * 60, from + 15)
  return to > from ? { from, to } : null
}
