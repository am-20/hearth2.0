import type { CalEvent, EventFields } from '../data/types'
import { addDays, diffDays, keyOf, type DateKey } from '../lib/dates'
import { changeOne } from './edit'
import { eventOn } from './model'
import { occurrences, type PosDay, type Repeat } from './repeat'

/**
 * Reads calendar files (.ics) exported from Apple Calendar, Google or Outlook and turns
 * their events into Hearth events: times in this device's time zone, Apple's repeat
 * rules, deleted and changed dates of a series, and Apple's travel time.
 */

export interface IcsResult {
  events: (CalEvent & { icsUid: string })[]
  calendars: string[]
  /** Events outside the years asked for. */
  outside: number
  /** Repeat rules with parts Hearth can't express, imported as close as possible. */
  simplified: string[]
}

interface Prop {
  name: string
  params: Record<string, string>
  value: string
}

type Block = Prop[]

/* ---------- Reading the file ---------- */

function unfold(text: string): string[] {
  return text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
}

function parseLine(line: string): Prop | null {
  // NAME;PARAM=a;PARAM="b:c":value — the first colon outside quotes ends the name part.
  let quoted = false
  let i = 0
  for (; i < line.length; i++) {
    const c = line[i]
    if (c === '"') quoted = !quoted
    else if (c === ':' && !quoted) break
  }
  if (i >= line.length) return null
  const [name, ...rest] = line.slice(0, i).split(';')
  const params: Record<string, string> = {}
  for (const p of rest) {
    const eq = p.indexOf('=')
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '')
  }
  return { name: name.toUpperCase(), params, value: line.slice(i + 1) }
}

const unescape = (s: string) => s.replace(/\\([nN,;\\])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c))

/** The VEVENT blocks and the calendar's name. */
function blocks(text: string): { name: string | null; events: Block[] } {
  const events: Block[] = []
  let name: string | null = null
  let current: Block | null = null
  let depth = 0
  for (const raw of unfold(text)) {
    const line = raw.trimEnd()
    if (!line) continue
    const prop = parseLine(line)
    if (!prop) continue
    if (prop.name === 'BEGIN') {
      if (prop.value.toUpperCase() === 'VEVENT' && !current) {
        current = []
        depth = 0
      } else if (current) depth++
      continue
    }
    if (prop.name === 'END') {
      if (current && depth === 0 && prop.value.toUpperCase() === 'VEVENT') {
        events.push(current)
        current = null
      } else if (current) depth--
      continue
    }
    // Skip what's inside an event's alarms.
    if (current && depth === 0) current.push(prop)
    else if (!current && prop.name === 'X-WR-CALNAME') name = unescape(prop.value).trim() || null
  }
  return { name, events }
}

const get = (b: Block, name: string) => b.find((p) => p.name === name)
const getAll = (b: Block, name: string) => b.filter((p) => p.name === name)

/* ---------- Dates and times ---------- */

interface When {
  date: DateKey
  /** "HH:mm" in this device's time, absent for whole days. */
  time?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Milliseconds since 1970 of a wall-clock time in a named time zone, or null if the zone is unknown. */
function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, s: number, zone: string): number | null {
  let fmt: Intl.DateTimeFormat
  try {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
  } catch {
    return null
  }
  const wall = Date.UTC(y, mo - 1, d, h, mi, s)
  const offsetAt = (t: number) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]))
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - t
  }
  let t = wall - offsetAt(wall)
  t = wall - offsetAt(t)
  return t
}

function localOf(t: number): When {
  const d = new Date(t)
  return { date: keyOf(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }
}

/** One date-time value: whole day, UTC ("Z"), in a named zone (TZID), or floating. */
function readWhen(value: string, params: Record<string, string>): When | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim())
  if (!m) return null
  const [, y, mo, d, h, mi, s, z] = m
  const date = `${y}-${mo}-${d}`
  if (h === undefined || params.VALUE === 'DATE') return { date }
  if (z) return localOf(Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s ?? 0)))
  const zone = params.TZID?.replace(/^\/+/, '')
  if (zone) {
    const t = zonedToUtc(+y, +mo, +d, +h, +mi, +(s ?? 0), zone)
    if (t !== null) return localOf(t)
  }
  return { date, time: `${h}:${mi}` }
}

/** "PT1H30M", "P1D", "-PT15M" → minutes. */
function minutesOf(duration: string): number | null {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(duration.trim())
  if (!m) return null
  const [, sign, w, d, h, mi] = m
  const total = (+(w ?? 0) * 7 + +(d ?? 0)) * 1440 + +(h ?? 0) * 60 + +(mi ?? 0)
  return sign === '-' ? -total : total
}

function addMinutes(w: When, minutes: number): When {
  const [h, mi] = (w.time ?? '00:00').split(':').map(Number)
  const [y, mo, d] = w.date.split('-').map(Number)
  const t = new Date(y, mo - 1, d, h, mi + minutes)
  return { date: keyOf(t), time: `${pad(t.getHours())}:${pad(t.getMinutes())}` }
}

/* ---------- Repeat rules ---------- */

const DAY_CODES: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }

function readRule(value: string, start: When): { rule: Repeat; simplified: boolean } | null {
  const parts = Object.fromEntries(
    value.split(';').map((p) => {
      const [k, v = ''] = p.split('=')
      return [k.toUpperCase(), v.toUpperCase()]
    }),
  )
  const freqs: Record<string, Repeat['freq']> = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }
  let freq = freqs[parts.FREQ]
  if (!freq) return null
  let simplified = false
  const rule: Repeat = { freq, interval: Math.max(1, parseInt(parts.INTERVAL || '1', 10) || 1) }

  const byDay = parts.BYDAY
    ? parts.BYDAY.split(',').map((x) => {
        const m = /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(x)
        return m ? { pos: m[1] ? parseInt(m[1], 10) : undefined, day: DAY_CODES[m[2]] } : null
      })
    : []
  if (byDay.some((x) => !x)) simplified = true
  const days = byDay.filter((x): x is { pos: number | undefined; day: number } => Boolean(x))
  const setPos = parts.BYSETPOS ? parts.BYSETPOS.split(',').map(Number) : []
  const monthDays = parts.BYMONTHDAY ? parts.BYMONTHDAY.split(',').map(Number) : []
  const months = parts.BYMONTH ? parts.BYMONTH.split(',').map(Number) : []

  // "Every weekday" can come as daily on Monday to Friday.
  if (freq === 'daily' && days.length && days.every((x) => x.pos === undefined)) {
    freq = rule.freq = 'weekly'
  }

  /** Weekdays plus a position: "the last Friday", "the first weekday". */
  const position = (): { pos: number; posDay: PosDay } | null => {
    const pos = days.length === 1 && days[0].pos !== undefined ? days[0].pos : setPos.length === 1 ? setPos[0] : undefined
    if (pos === undefined || !days.length) return null
    if (pos !== -1 && (pos < 1 || pos > 5)) return null
    const set = days.map((x) => x.day).sort()
    const same = (a: number[]) => a.length === set.length && a.every((x, i) => x === set[i])
    const posDay: PosDay | null =
      set.length === 1 ? set[0] : same([1, 2, 3, 4, 5]) ? 'weekday' : same([0, 6]) ? 'weekend' : same([0, 1, 2, 3, 4, 5, 6]) ? 'day' : null
    return posDay === null ? null : { pos, posDay }
  }

  if (freq === 'weekly') {
    if (days.length) rule.days = [...new Set(days.map((x) => x.day))]
    // Only matters every 2+ weeks: which days count as the same week.
    if (parts.WKST === 'SU' && rule.interval > 1) rule.wkst = 0
    if (days.some((x) => x.pos !== undefined) || monthDays.length || months.length || setPos.length) simplified = true
  } else if (freq === 'monthly') {
    const p = position()
    // Apple's "last day of the month": the last of the 28th to 31st that the month has.
    const lastDay = !days.length && setPos.length === 1 && setPos[0] === -1 && [28, 29, 30, 31].every((d) => monthDays.includes(d))
    if (p) Object.assign(rule, p)
    else if (lastDay || (monthDays.length === 1 && monthDays[0] === -1)) Object.assign(rule, { pos: -1, posDay: 'day' })
    else if (monthDays.length && monthDays.every((d) => d >= 1 && d <= 31)) rule.monthDays = monthDays
    if (setPos.length && !p && !lastDay) simplified = true
    if ((days.length && !p) || (monthDays.length && monthDays.some((d) => d < 1) && !(monthDays.length === 1 && monthDays[0] === -1)))
      simplified = true
  } else if (freq === 'yearly') {
    if (months.length) rule.months = months.filter((m) => m >= 1 && m <= 12)
    const p = position()
    if (p) Object.assign(rule, p)
    else if (days.length || setPos.length) simplified = true
    const startDay = Number(start.date.slice(8, 10))
    if (monthDays.length && !(monthDays.length === 1 && monthDays[0] === startDay)) simplified = true
  } else if (days.length || monthDays.length || months.length || setPos.length) {
    simplified = true
  }
  for (const k of ['BYHOUR', 'BYMINUTE', 'BYSECOND', 'BYYEARDAY', 'BYWEEKNO']) if (parts[k]) simplified = true

  if (parts.COUNT) rule.count = Math.max(1, parseInt(parts.COUNT, 10) || 1)
  else if (parts.UNTIL) {
    const until = readWhen(parts.UNTIL, {})
    if (until) {
      // Apple's "save for future events" ends the old series a little before the split
      // date's start time; that date then belongs to the new series only.
      rule.until = start.time && until.time && until.time < start.time ? addDays(until.date, -1) : until.date
    }
  }
  return { rule, simplified }
}

/* ---------- Events ---------- */

/** A series written in a named zone: its wall-clock times there, to place each date. */
interface Zoned {
  zone: string
  /** Days between the wall date there and the date here. */
  shift: number
  startTime: string
  /** Days from the wall start to the wall end. */
  span: number
  endTime: string
}

interface Parsed {
  uid: string
  zoned?: Zoned
  fields: EventFields
  repeat?: Repeat
  simplified: boolean
  exdates: DateKey[]
  recurrenceId?: DateKey
  cancelled: boolean
}

const TRAVEL_STEPS = [0, 5, 15, 30, 60, 90, 120]

function readEvent(b: Block, n: number): Parsed | null {
  const dtstart = get(b, 'DTSTART')
  if (!dtstart) return null
  const start = readWhen(dtstart.value, dtstart.params)
  if (!start) return null
  const allDay = start.time === undefined

  let end: When | null = null
  const dtend = get(b, 'DTEND')
  const duration = get(b, 'DURATION')
  if (dtend) end = readWhen(dtend.value, dtend.params)
  else if (duration) {
    const m = minutesOf(duration.value)
    if (m !== null) end = allDay ? { date: addDays(start.date, Math.max(1, Math.round(m / 1440))) } : addMinutes(start, m)
  }
  if (allDay) {
    // The end of a whole-day event is the day after it.
    const last = end && end.date > start.date ? addDays(end.date, -1) : start.date
    end = { date: last }
  } else if (!end || end.date < start.date || (end.date === start.date && (end.time ?? '') < (start.time ?? ''))) {
    end = { ...start }
  }

  const text = (name: string) => {
    const p = get(b, name)
    const v = p ? unescape(p.value).trim() : ''
    return v || undefined
  }
  let travel: number | undefined
  const tr = get(b, 'X-APPLE-TRAVEL-DURATION')
  if (tr && !allDay) {
    const m = minutesOf(tr.value)
    if (m && m > 0) travel = TRAVEL_STEPS.reduce((best, s) => (Math.abs(s - m) < Math.abs(best - m) ? s : best), 0) || undefined
  }

  const rrule = get(b, 'RRULE')
  const rule = rrule ? readRule(rrule.value, start) : null
  // In another time zone the start can land on the day before or after; the rule's
  // weekdays and dates move with it.
  const wall = /^(\d{4})(\d{2})(\d{2})/.exec(dtstart.value.trim())
  const shift = rule && wall ? diffDays(`${wall[1]}-${wall[2]}-${wall[3]}`, start.date) : 0
  if (rule && shift) {
    const r = rule.rule
    if (r.days) r.days = r.days.map((d) => (((d + shift) % 7) + 7) % 7)
    if (typeof r.posDay === 'number') r.posDay = (((r.posDay + shift) % 7) + 7) % 7
    // "The last day" or "the first weekday" can't move by a day and stay the same kind of rule.
    else if (r.pos !== undefined) rule.simplified = true
    if (r.monthDays) {
      const moved = r.monthDays.map((d) => d + shift)
      if (moved.every((d) => d >= 1 && d <= 31)) r.monthDays = moved
      else rule.simplified = true
    }
  }
  let zoned: Zoned | undefined
  const zone = dtstart.params.TZID?.replace(/^\/+/, '')
  const wallEnd = dtend && /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/.exec(dtend.value.trim())
  const wallStart = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/.exec(dtstart.value.trim())
  if (rule && zone && wallStart && wallEnd && dtend?.params.TZID === dtstart.params.TZID && zonedToUtc(2000, 1, 1, 0, 0, 0, zone) !== null) {
    const ws = `${wallStart[1]}-${wallStart[2]}-${wallStart[3]}`
    zoned = {
      zone,
      shift,
      startTime: `${wallStart[4]}:${wallStart[5]}`,
      span: diffDays(ws, `${wallEnd[1]}-${wallEnd[2]}-${wallEnd[3]}`),
      endTime: `${wallEnd[4]}:${wallEnd[5]}`,
    }
  }
  const exdates = getAll(b, 'EXDATE').flatMap((p) =>
    p.value.split(',').flatMap((v) => {
      const w = readWhen(v, p.params)
      return w ? [w.date] : []
    }),
  )
  const rid = get(b, 'RECURRENCE-ID')
  const recurrenceId = rid ? readWhen(rid.value, rid.params)?.date : undefined

  return {
    uid: text('UID') ?? `no-uid-${n}`,
    zoned,
    fields: {
      title: text('SUMMARY') ?? 'Untitled',
      allDay,
      start: start.date,
      startTime: start.time,
      end: end.date,
      endTime: allDay ? undefined : end.time,
      // Apple puts a place's name and address on separate lines.
      location: text('LOCATION')?.split(/\s*\n\s*/).filter(Boolean).join(', '),
      notes: text('DESCRIPTION'),
      url: text('URL'),
      travel,
    },
    repeat: rule?.rule,
    simplified: Boolean(rule?.simplified),
    exdates,
    recurrenceId,
    cancelled: (text('STATUS') ?? '').toUpperCase() === 'CANCELLED',
  }
}

/** The local date and time of a wall-clock time in a zone. */
function zonedLocal(date: DateKey, time: string, zone: string): When | null {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const t = zonedToUtc(y, mo, d, h, mi, 0, zone)
  return t === null ? null : localOf(t)
}

/**
 * A series repeats at the same time in its own zone. Where that zone changes its clocks
 * and this one doesn't (or the other way round), those dates get their own time here.
 */
function placeEachDate(e: CalEvent, z: Zoned, from: DateKey, to: DateKey): CalEvent {
  const span = diffDays(e.start, e.end)
  for (const d of occurrences(e.start, e.repeat, from, to)) {
    if (e.exceptions?.[d]) continue
    const wall = addDays(d, -z.shift)
    const s = zonedLocal(wall, z.startTime, z.zone)
    const en = zonedLocal(addDays(wall, z.span), z.endTime, z.zone)
    if (!s || !en) continue
    if (s.date === d && s.time === e.startTime && en.date === addDays(d, span) && en.time === e.endTime) continue
    e = { ...e, ...changeOne(e, d, { ...eventOn(e, d), start: s.date, startTime: s.time, end: en.date, endTime: en.time }) }
  }
  return e
}

/** Drops undefined values, which JSON would drop anyway. */
function tidy<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

/**
 * Turns one or more .ics files into events. Only events with a date in from…to come
 * over; a repeating series comes over whole if any of its dates falls in that range.
 */
export function readIcs(files: { name: string; text: string }[], from: DateKey, to: DateKey, now = Date.now()): IcsResult {
  const result: IcsResult = { events: [], calendars: [], outside: 0, simplified: [] }
  for (const file of files) {
    const { name, events } = blocks(file.text)
    const calendar = name ?? file.name.replace(/\.ics$/i, '')
    if (!result.calendars.includes(calendar)) result.calendars.push(calendar)

    const parsed = events.map(readEvent).filter((p): p is Parsed => Boolean(p))
    const masters = new Map<string, Parsed>()
    for (const p of parsed) if (!p.recurrenceId && !p.cancelled) masters.set(p.uid, p)

    for (const master of masters.values()) {
      let e: CalEvent = tidy({ ...master.fields, repeat: master.repeat, calendar, createdAt: now })
      if (master.repeat) {
        const exceptions: CalEvent['exceptions'] = {}
        for (const d of master.exdates) exceptions[d] = { deleted: true }
        e = { ...e, exceptions }
        if (master.zoned) e = placeEachDate(e, master.zoned, from, to)
        // Dates of the series that were changed or cancelled on their own.
        for (const o of parsed) {
          if (o.uid !== master.uid || !o.recurrenceId) continue
          if (o.cancelled) e = { ...e, exceptions: { ...e.exceptions, [o.recurrenceId]: { deleted: true } } }
          else e = { ...e, ...changeOne(e, o.recurrenceId, tidy(o.fields)) }
        }
        if (!Object.keys(e.exceptions ?? {}).length) delete e.exceptions
        if (master.simplified) result.simplified.push(master.fields.title)
      }
      const inRange = master.repeat
        ? occurrences(e.start, e.repeat, from, to).length > 0 ||
          Object.values(e.exceptions ?? {}).some((x) => !x.deleted && x.start !== undefined && x.start >= from && x.start <= to)
        : e.end >= from && e.start <= to
      if (!inRange) {
        result.outside++
        continue
      }
      result.events.push({ ...e, icsUid: master.uid })
    }

    // Changed dates whose series isn't in the file stand on their own.
    for (const o of parsed) {
      if (!o.recurrenceId || o.cancelled || masters.has(o.uid)) continue
      const e: CalEvent = tidy({ ...o.fields, calendar, createdAt: now })
      if (e.end < from || e.start > to) {
        result.outside++
        continue
      }
      result.events.push({ ...e, icsUid: `${o.uid}@${o.recurrenceId}` })
    }
  }
  // The same calendar chosen twice: each event comes over once.
  const seen = new Set<string>()
  result.events = result.events.filter((e) => !seen.has(e.icsUid) && Boolean(seen.add(e.icsUid)))
  return result
}
