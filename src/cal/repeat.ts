import { addDays, addMonths, daysInMonth, diffDays, makeKey, parts, startOfWeek, weekday, type DateKey } from '../lib/dates'

/**
 * A repeat rule with the same options as Apple Calendar and Reminders:
 * presets, Custom (every N days / weeks on chosen days / months on dates or
 * "the last Friday" / years in chosen months), and End repeat.
 */
export type Freq = 'daily' | 'weekly' | 'monthly' | 'yearly'
/** A weekday (0 = Sunday), or any day, a weekday or a weekend day. */
export type PosDay = number | 'day' | 'weekday' | 'weekend'

export interface Repeat {
  freq: Freq
  interval: number
  /** Weekly: which weekdays. */
  days?: number[]
  /** Monthly "Each": which dates. */
  monthDays?: number[]
  /** Yearly: which months, 1–12. */
  months?: number[]
  /** Monthly or yearly "On the…": first (1) … fifth (5), or last (-1). */
  pos?: number
  posDay?: PosDay
  /** End repeat on this date… */
  until?: DateKey
  /** …or after this many times. */
  count?: number
  /** Tasks: the next one is counted from when it was done. */
  afterDone?: boolean
  /** Weeks start on Sunday instead of Monday (rules imported from Apple with WKST=SU). */
  wkst?: 0
}

const MAX_PERIODS = 20_000

const mondayFirst = (d: number) => (d + 6) % 7
/** Where a weekday sits in the rule's week. */
const inWeek = (r: Repeat, d: number) => (r.wkst === 0 ? d : mondayFirst(d))
/** The first day of the rule's week holding k. */
const weekOf = (r: Repeat, k: DateKey) => (r.wkst === 0 ? addDays(k, -weekday(k)) : startOfWeek(k))

function matchesPosDay(k: DateKey, posDay: PosDay) {
  const w = weekday(k)
  if (posDay === 'day') return true
  if (posDay === 'weekday') return w >= 1 && w <= 5
  if (posDay === 'weekend') return w === 0 || w === 6
  return w === posDay
}

/** "The last Friday", "the first weekday"… of a month. */
function nthOfMonth(year: number, month0: number, pos: number, posDay: PosDay): DateKey | null {
  const all: DateKey[] = []
  for (let d = 1; d <= daysInMonth(year, month0); d++) {
    const k = makeKey(year, month0, d)
    if (matchesPosDay(k, posDay)) all.push(k)
  }
  return (pos === -1 ? all[all.length - 1] : all[pos - 1]) ?? null
}

/** The dates the rule produces in its p-th period after the start's period, in order. */
function period(start: DateKey, r: Repeat, p: number): DateKey[] {
  const step = Math.max(1, r.interval) * p
  const s = parts(start)
  switch (r.freq) {
    case 'daily':
      return [addDays(start, step)]
    case 'weekly': {
      const first = addDays(weekOf(r, start), step * 7)
      const days = r.days?.length ? r.days : [weekday(start)]
      return [...days].sort((a, b) => inWeek(r, a) - inWeek(r, b)).map((d) => addDays(first, inWeek(r, d)))
    }
    case 'monthly': {
      const first = new Date(s.year, s.month0 + step, 1)
      const y = first.getFullYear()
      const m = first.getMonth()
      if (r.pos && r.posDay !== undefined) {
        const k = nthOfMonth(y, m, r.pos, r.posDay)
        return k ? [k] : []
      }
      const dates = r.monthDays?.length ? r.monthDays : [s.day]
      // Like Apple, a month without that date (the 31st in April) is skipped.
      return [...dates].sort((a, b) => a - b).filter((d) => d <= daysInMonth(y, m)).map((d) => makeKey(y, m, d))
    }
    case 'yearly': {
      const y = s.year + step
      const months = r.months?.length ? r.months : [s.month0 + 1]
      const out: DateKey[] = []
      for (const mo of [...months].sort((a, b) => a - b)) {
        if (r.pos && r.posDay !== undefined) {
          const k = nthOfMonth(y, mo - 1, r.pos, r.posDay)
          if (k) out.push(k)
        } else if (s.day <= daysInMonth(y, mo - 1)) {
          out.push(makeKey(y, mo - 1, s.day))
        }
      }
      return out
    }
  }
}

/** Roughly which period holds a date, so long series can skip ahead. */
function periodIndex(start: DateKey, r: Repeat, k: DateKey) {
  const n = Math.max(1, r.interval)
  const s = parts(start)
  const t = parts(k)
  switch (r.freq) {
    case 'daily':
      return Math.floor(diffDays(start, k) / n)
    case 'weekly':
      return Math.floor(diffDays(weekOf(r, start), weekOf(r, k)) / 7 / n)
    case 'monthly':
      return Math.floor((t.year * 12 + t.month0 - (s.year * 12 + s.month0)) / n)
    case 'yearly':
      return Math.floor((t.year - s.year) / n)
  }
}

/**
 * Every date of a series between from and to (inclusive). The start date is always
 * the first one, as in Apple Calendar.
 */
export function occurrences(start: DateKey, r: Repeat | undefined, from: DateKey, to: DateKey): DateKey[] {
  if (!r) return start >= from && start <= to ? [start] : []
  const out: DateKey[] = []
  let seen = 0
  const take = (k: DateKey) => {
    seen++
    if (k >= from && k <= to) out.push(k)
  }
  take(start)
  if (r.count === 1) return out
  // Without a count, whole periods before `from` can be skipped.
  let p = r.count ? 0 : Math.max(0, periodIndex(start, r, from) - 1)
  for (let i = 0; i < MAX_PERIODS; i++, p++) {
    for (const k of period(start, r, p)) {
      if (k <= start) continue
      if (k > to || (r.until && k > r.until)) return out
      take(k)
      if (r.count && seen >= r.count) return out
    }
  }
  return out
}

/** The first date of the series after `after`, or null when it has ended. */
export function nextAfter(start: DateKey, r: Repeat, after: DateKey): DateKey | null {
  let window = 31
  while (window < 366 * 30) {
    const found = occurrences(start, r, addDays(after, 1), addDays(after, window))
    if (found.length) return found[0]
    window *= 4
  }
  return null
}

/** For "after done" tasks: the same interval counted from the day it was done. */
export function afterDoneNext(r: Repeat, doneOn: DateKey): DateKey {
  const n = Math.max(1, r.interval)
  if (r.freq === 'daily') return addDays(doneOn, n)
  if (r.freq === 'weekly') return addDays(doneOn, 7 * n)
  if (r.freq === 'monthly') return addMonths(doneOn, n)
  return addMonths(doneOn, 12 * n)
}

/* ---------- Presets and words ---------- */

/** When the start date moves, a preset moves with it ("Every Week" stays on the new weekday). */
export function followStart(r: Repeat | undefined, from: DateKey, to: DateKey): Repeat | undefined {
  if (!r || from === to) return r
  const p = presetOf(r, from)
  if (p === 'Custom' || p === 'Never') return r
  const moved: Repeat = { ...presetRule(p, to)! }
  if (r.until) moved.until = r.until < to ? to : r.until
  if (r.count) moved.count = r.count
  if (r.afterDone) moved.afterDone = true
  return moved
}

export const PRESETS = ['Never', 'Every Day', 'Every Weekday', 'Every Week', 'Every 2 Weeks', 'Every Month', 'Every Year'] as const
export type Preset = (typeof PRESETS)[number]

export function presetRule(p: Preset, start: DateKey): Repeat | undefined {
  const { day } = parts(start)
  switch (p) {
    case 'Never':
      return undefined
    case 'Every Day':
      return { freq: 'daily', interval: 1 }
    case 'Every Weekday':
      return { freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] }
    case 'Every Week':
      return { freq: 'weekly', interval: 1, days: [weekday(start)] }
    case 'Every 2 Weeks':
      return { freq: 'weekly', interval: 2, days: [weekday(start)] }
    case 'Every Month':
      return { freq: 'monthly', interval: 1, monthDays: [day] }
    case 'Every Year':
      return { freq: 'yearly', interval: 1 }
  }
}

const sameSet = (a: number[] | undefined, b: number[] | undefined) =>
  (a ?? []).length === (b ?? []).length && (a ?? []).every((x) => (b ?? []).includes(x))

/** Which preset a rule is, or "Custom". End repeat and "after done" don't count. */
export function presetOf(r: Repeat | undefined, start: DateKey): Preset | 'Custom' {
  if (!r) return 'Never'
  for (const p of PRESETS.slice(1)) {
    const q = presetRule(p, start)!
    if (
      q.freq === r.freq &&
      q.interval === r.interval &&
      !r.pos &&
      sameSet(q.days ?? (r.freq === 'weekly' ? [weekday(start)] : undefined), r.days ?? (r.freq === 'weekly' ? [weekday(start)] : undefined)) &&
      sameSet(q.monthDays ?? (r.freq === 'monthly' ? [parts(start).day] : undefined), r.monthDays ?? (r.freq === 'monthly' ? [parts(start).day] : undefined)) &&
      sameSet(q.months ?? (r.freq === 'yearly' ? [parts(start).month0 + 1] : undefined), r.months ?? (r.freq === 'yearly' ? [parts(start).month0 + 1] : undefined))
    )
      return p
  }
  return 'Custom'
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const POS_NAMES: Record<number, string> = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', [-1]: 'last' }

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]
  return `${n}${s}`
}

const list = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`

export const posDayName = (d: PosDay) => (d === 'day' ? 'day' : d === 'weekday' ? 'weekday' : d === 'weekend' ? 'weekend day' : DAY_NAMES[d])

/** "Every 2 weeks on Monday and Friday", "Every month on the last Friday"… */
export function describe(r: Repeat | undefined, start: DateKey): string {
  if (!r) return 'Never'
  const preset = presetOf(r, start)
  let text: string
  if (preset !== 'Custom' && preset !== 'Never') {
    text = preset.charAt(0) + preset.slice(1).toLowerCase()
  } else {
    const n = Math.max(1, r.interval)
    const every = (unit: string) => (n === 1 ? `Every ${unit}` : `Every ${n} ${unit}s`)
    switch (r.freq) {
      case 'daily':
        text = every('day')
        break
      case 'weekly': {
        const days = (r.days?.length ? r.days : [weekday(start)]).slice().sort((a, b) => mondayFirst(a) - mondayFirst(b))
        text = r.afterDone ? every('week') : `${every('week')} on ${list(days.map((d) => DAY_NAMES[d]))}`
        break
      }
      case 'monthly':
        text =
          r.pos && r.posDay !== undefined
            ? `${every('month')} on the ${POS_NAMES[r.pos]} ${posDayName(r.posDay)}`
            : `${every('month')} on the ${list((r.monthDays?.length ? r.monthDays : [parts(start).day]).slice().sort((a, b) => a - b).map(ordinal))}`
        break
      case 'yearly': {
        const months = (r.months?.length ? r.months : [parts(start).month0 + 1]).slice().sort((a, b) => a - b)
        const names = list(months.map((m) => MONTH_NAMES[m - 1]))
        text =
          r.pos && r.posDay !== undefined
            ? `${every('year')} on the ${POS_NAMES[r.pos]} ${posDayName(r.posDay)} of ${names}`
            : `${every('year')} in ${names}`
        break
      }
    }
  }
  return r.afterDone ? `${text} after done` : text
}

/** "Never", "After 10 times", "31 Dec 2027" */
export const endRepeatLabel = (r: Repeat) => {
  if (r.until) return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(r.until + 'T00:00'))
  if (r.count) return `After ${r.count} times`
  return 'Never'
}
