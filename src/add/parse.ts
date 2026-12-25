import type { Repeat } from '../cal/repeat'
import { addDays, addMonths, type DateKey, daysInMonth, fromMin, makeKey, parts, toMin, weekday } from '../lib/dates'

/**
 * Reads one typed or dictated line, in English or Russian, the way you'd say it:
 * "Dentist tomorrow 15:00", "Позвонить маме в воскресенье утром", "Gym every mon wed fri 19:00-20:30".
 *
 * - An exact time or a time range makes an event (1 hour unless a length is given).
 * - A part of the day ("morning", "вечером") makes a task at that time.
 * - No date and no time: a task for the Inbox.
 */

export type TokenKind = 'date' | 'time' | 'rep' | 'list' | 'flag'

export interface Token {
  from: number
  to: number
  kind: TokenKind
}

export interface Parsed {
  title: string
  kind: 'task' | 'event'
  date?: DateKey
  time?: string
  /** Events: when it ends. */
  endDate?: DateKey
  endTime?: string
  repeat?: Repeat
  /** The list's name, as typed after #. */
  list?: string
  flagged?: boolean
  /** What was understood, by where it is in the line. */
  tokens: Token[]
}

/** Parts of the day: tasks at these times. */
export const DAY_PARTS = { morning: 9 * 60, afternoon: 14 * 60, evening: 19 * 60, night: 21 * 60 }
const EVENT_MINUTES = 60

// Letters and digits in any script: JavaScript's \b only knows Latin letters.
const L = '(?<![\\p{L}\\p{N}])'
const R = '(?![\\p{L}\\p{N}])'

const DAY_EN = 'sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?'
const DAY_RU = 'воскресень\\p{L}*|вс|понедельник\\p{L}*|пн|вторник\\p{L}*|вт|сред[аыу]|средам\\p{L}*|ср|четверг\\p{L}*|чт|пятниц\\p{L}*|пт|суббот\\p{L}*|сб'
const MON_EN = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
const MON_RU = 'январ\\p{L}*|феврал\\p{L}*|март\\p{L}*|апрел\\p{L}*|ма[йя]|июн\\p{L}*|июл\\p{L}*|август\\p{L}*|сентябр\\p{L}*|октябр\\p{L}*|ноябр\\p{L}*|декабр\\p{L}*'
const ORD = '(?:st|nd|rd|th)?'
const NUM_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, other: 2, один: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4 }

const DAY_KEYS: [string[], number][] = [
  [['sun', 'вс', 'воскр'], 0],
  [['mon', 'пн', 'понед'], 1],
  [['tue', 'вт'], 2],
  [['wed', 'ср'], 3],
  [['thu', 'чт', 'четв'], 4],
  [['fri', 'пт', 'пятн'], 5],
  [['sat', 'сб', 'субб'], 6],
]
const dayOf = (w: string) => DAY_KEYS.find(([keys]) => keys.some((k) => w.toLowerCase().startsWith(k)))?.[1] ?? -1
const daysIn = (s: string, re: string) => [...s.matchAll(new RegExp(re, 'giu'))].map((m) => dayOf(m[0])).filter((d) => d >= 0)

const MONTH_KEYS = ['jan|январ', 'feb|феврал', 'mar|март', 'apr|апрел', 'may|ма', 'jun|июн', 'jul|июл', 'aug|август', 'sep|сентябр', 'oct|октябр', 'nov|ноябр', 'dec|декабр']
const monthOf = (w: string) => MONTH_KEYS.findIndex((k) => k.split('|').some((p) => w.toLowerCase().startsWith(p)))

/**
 * After a bare number like "10-12" or "в 2", an ordinary word means it was a count ("10-12 pages",
 * "в 2 раза"), unless the word is about when: "lunch 12-13 tomorrow", "в 10 утра".
 */
const WHEN_WORD = new RegExp(
  `^\\s+(?:[#!]|(?:today|tonight|tomorrow|tmrw?|day|on|next|every|this|in|at|for|from|the|weekdays?|weekend|daily|weekly|monthly|yearly|` +
    `morning|afternoon|evening|night|noon|midday|midnight|${DAY_EN}|${MON_EN}|сегодня|завтра|послезавтра|в|во|на|по|с|до|через|` +
    `кажд\\p{L}*|ежедн\\p{L}*|еженед\\p{L}*|ежемес\\p{L}*|ежегод\\p{L}*|утр\\p{L}*|дн[её]м|дня|вечер\\p{L}*|ноч\\p{L}*|час\\p{L}*|мин\\p{L}*|${DAY_RU}|${MON_RU})(?![\\p{L}\\p{N}]))`,
  'iu',
)
const countFollows = (m: RegExpExecArray) => {
  const rest = m.input.slice(m.index + m[0].length)
  return /^\s+\p{L}/u.test(rest) && !WHEN_WORD.test(rest)
}

const num = (s: string | undefined) => (s === undefined ? NaN : /^\d+$/.test(s) ? parseInt(s, 10) : (NUM_WORDS[s.toLowerCase()] ?? NaN))

/** The next date on this weekday: after today, or from today with `orToday`. */
const nextWeekday = (today: DateKey, d: number, orToday = false) => {
  const n = (d - weekday(today) + 7) % 7
  return addDays(today, n === 0 && !orToday ? 7 : n)
}

/** The next date with this day of the month, from today on. */
function nextMonthDay(today: DateKey, day: number): DateKey | null {
  if (day < 1 || day > 31) return null
  const { year, month0 } = parts(today)
  for (let i = 0; i < 13; i++) {
    const m0 = month0 + i
    const y = year + Math.floor(m0 / 12)
    if (day > daysInMonth(y, m0 % 12)) continue
    const k = makeKey(y, m0 % 12, day)
    if (k >= today) return k
  }
  return null
}

/** A day and month, this year, or next year if it has passed. */
function dayMonth(today: DateKey, day: number, month0: number, year?: number): DateKey | null {
  if (month0 < 0 || month0 > 11 || day < 1) return null
  const y = year ?? parts(today).year
  if (day > daysInMonth(y, month0)) return null
  const k = makeKey(y, month0, day)
  return year === undefined && k < today ? makeKey(y + 1, month0, day) : k
}

/** "3pm", "15", "15:30" → minutes; bare hours 1–6 read as the afternoon. */
function clock(h: string, m: string | undefined, ampm: string | undefined, bare = false): number | null {
  let hour = parseInt(h, 10)
  const min = m ? parseInt(m, 10) : 0
  if (min > 59) return null
  const ap = ampm?.toLowerCase()
  if (ap) {
    if (hour < 1 || hour > 12) return null
    if (ap === 'pm' && hour < 12) hour += 12
    if (ap === 'am' && hour === 12) hour = 0
  } else if (bare && !m && hour >= 1 && hour <= 6) hour += 12
  if (hour > 24 || (hour === 24 && min)) return null
  return (hour % 24) * 60 + min
}

interface Found {
  date?: DateKey
  /** A repeat's first date, used when no date was typed. */
  repeatStart?: DateKey
  start?: number
  end?: number
  length?: number
  /** A part of the day: the time of a task, not an event. */
  soft?: boolean
  repeat?: Repeat
  list?: string
  flagged?: boolean
}

interface Rule {
  kind: TokenKind
  re: RegExp
  read: (m: RegExpExecArray, today: DateKey) => Found | null
}

const rule = (kind: TokenKind, src: string, read: Rule['read']): Rule => ({ kind, re: new RegExp(`${L}(?:${src})${R}`, 'giu'), read })

const T = '(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?'

const RULES: Rule[] = [
  // ---------- repeats ----------
  rule('rep', `(?:every\\s+month|monthly)\\s+on\\s+the\\s+(\\d{1,2})${ORD}|on\\s+the\\s+(\\d{1,2})${ORD}\\s+(?:of\\s+)?every\\s+month`, (m, t) => {
    const d = nextMonthDay(t, num(m[1] ?? m[2]))
    return d ? { repeatStart: d, repeat: { freq: 'monthly', interval: 1 } } : null
  }),
  rule('rep', 'каждый\\s+месяц\\s+(\\d{1,2})(?:-?го|-?е)?(?:\\s+числа)?|(\\d{1,2})-?го\\s+(?:числа\\s+)?каждого\\s+месяца', (m, t) => {
    const d = nextMonthDay(t, num(m[1] ?? m[2]))
    return d ? { repeatStart: d, repeat: { freq: 'monthly', interval: 1 } } : null
  }),
  rule('rep', 'every\\s+weekday|weekdays|по\\s+будням|каждый\\s+будний\\s+день', (_m, t) => ({
    repeatStart: [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(t, n)).find((k) => weekday(k) % 6 !== 0),
    repeat: { freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] },
  })),
  rule('rep', `every\\s+((?:${DAY_EN})(?:\\s*(?:,|and|&)?\\s*(?:${DAY_EN}))*)`, (m, t) => weeklyOn(daysIn(m[1], `${L}(?:${DAY_EN})${R}`), t)),
  rule('rep', `(?:кажд(?:ый|ую|ое)|по)\\s+((?:${DAY_RU})(?:\\s*(?:,|и)?\\s*(?:${DAY_RU}))*)`, (m, t) => weeklyOn(daysIn(m[1], `${L}(?:${DAY_RU})${R}`), t)),
  rule('rep', 'every\\s+(?:(other|\\d+)\\s+)?(day|week|month|year)s?|(daily|weekly|monthly|yearly|annually)', (m) => {
    const unit = (m[2] ?? { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year', annually: 'year' }[m[3].toLowerCase()])!.toLowerCase()
    return everyN(unit, m[1] ? num(m[1]) : 1)
  }),
  rule('rep', 'каждый\\s+(день|месяц|год)|каждую\\s+(неделю)|ежедневно|еженедельно|ежемесячно|ежегодно', (m) => {
    const w = (m[1] ?? m[2] ?? m[0]).toLowerCase()
    const unit = w.startsWith('ежедн') || w === 'день' ? 'day' : w.startsWith('ежен') || w === 'неделю' ? 'week' : w.startsWith('ежем') || w === 'месяц' ? 'month' : 'year'
    return everyN(unit, 1)
  }),
  rule('rep', 'кажд(?:ые|ый|ую)\\s+(\\d+|два|две|три|четыре)\\s+(дн\\p{L}*|день|недел\\p{L}*|месяц\\p{L}*|год\\p{L}*|лет)|раз\\s+в\\s+(\\d+|два|две|три|четыре)\\s+(дн\\p{L}*|недел\\p{L}*|месяц\\p{L}*|год\\p{L}*|лет)', (m) => {
    const n = num(m[1] ?? m[3])
    const w = (m[2] ?? m[4]).toLowerCase()
    return everyN(w.startsWith('д') ? 'day' : w.startsWith('н') ? 'week' : w.startsWith('м') ? 'month' : 'year', n)
  }),

  // ---------- times: ranges first ----------
  rule('time', `(?:from\\s+|с\\s+)?${T}\\s*(?:-|–|—|to|до)\\s*${T}`, (m) => {
    const hasMark = Boolean(m[2] || m[3] || m[5] || m[6]) || /^(from|с)\s/i.test(m[0])
    // A bare "2-3" is a time only if it reads like hours and nothing countable follows.
    const ap2 = m[6]
    const end = clock(m[4], m[5], ap2, true)
    const start = clock(m[1], m[2], m[3] ?? (ap2 && parseInt(m[1], 10) <= parseInt(m[4], 10) ? ap2 : undefined), true)
    if (start === null || end === null) return null
    if (!hasMark && (end <= start || parseInt(m[1], 10) < 6 || countFollows(m))) return null
    return { start, end }
  }),
  rule('time', '(?:for|на)\\s+(\\d+(?:[.,]5)?)\\s*(?:h|hrs?|hours?|час\\p{L}*|ч)|(?:for|на)\\s+(\\d+)\\s*(?:m|mins?|minutes?|мин\\p{L}*)', (m) => ({
    length: m[1] ? Math.round(parseFloat(m[1].replace(',', '.')) * 60) : parseInt(m[2], 10),
  })),
  rule('time', '(?:at\\s+|@\\s*|в\\s+|во\\s+)?(\\d{1,2}):(\\d{2})\\s*(am|pm)?', (m) => nn(clock(m[1], m[2], m[3]))),
  rule('time', '(?:at\\s+)?(\\d{1,2})\\s*(am|pm)', (m) => nn(clock(m[1], undefined, m[2]))),
  rule('time', '(?:at|в|во)\\s+(\\d{1,2})(?:\\s*(?:час\\p{L}*|ч))?(?:\\s+(утра|дня|вечера|ночи))?', (m) => {
    if (!m[2] && countFollows(m)) return null
    const h = parseInt(m[1], 10)
    // "в 10 утра", "в 3 дня", "в 7 вечера", "в 11 ночи" / "в 2 ночи"
    const part = m[2]?.toLowerCase()
    if (!part) return nn(clock(m[1], undefined, undefined, true))
    if (h < 1 || h > 12) return null
    const pm = part === 'дня' || part === 'вечера' || (part === 'ночи' && h >= 9)
    return nn(clock(m[1], undefined, pm ? 'pm' : 'am'))
  }),
  rule('time', '(?:at\\s+)?(noon|midday|midnight)|(?:в\\s+)?(полдень|полночь)', (m) => {
    const w = (m[1] ?? m[2]).toLowerCase()
    return { start: w === 'midnight' || w === 'полночь' ? 0 : 12 * 60 }
  }),
  rule('time', 'tonight|сегодня\\s+вечером', (_m, t) => ({ date: t, start: DAY_PARTS.evening, soft: true })),
  rule('time', '(this\\s+|in\\s+the\\s+)?(morning|afternoon|evening)|at\\s+(night)|(утром|с\\s+утра|дн[её]м|вечером|ночью)', (m) => {
    // "Morning routine" is a name; "call mom tomorrow morning" is a time.
    if (m[2] && !m[1] && m.index === 0) return null
    const w = (m[2] ?? m[3] ?? m[4]).toLowerCase()
    const part = w === 'morning' || w.includes('утр') ? 'morning' : w === 'afternoon' || w.startsWith('дн') ? 'afternoon' : w === 'evening' || w === 'вечером' ? 'evening' : 'night'
    return { start: DAY_PARTS[part], soft: true }
  }),

  // ---------- dates ----------
  rule('date', 'day\\s+after\\s+tomorrow|послезавтра', (_m, t) => ({ date: addDays(t, 2) })),
  rule('date', 'today|сегодня', (_m, t) => ({ date: t })),
  rule('date', 'tomorrow|tmrw|tmr|завтра', (_m, t) => ({ date: addDays(t, 1) })),
  rule('date', 'in\\s+(\\d+|a|an|one|two|three|four)\\s+(days?|weeks?|months?)', (m, t) => inN(num(m[1]), m[2], t)),
  rule('date', 'через\\s+(?:(\\d+|один|одну|два|две|три|четыре)\\s+)?(дн\\p{L}*|день|недел\\p{L}*|месяц\\p{L}*)', (m, t) => inN(m[1] ? num(m[1]) : 1, m[2], t)),
  rule('date', 'next\\s+week|на\\s+следующей\\s+неделе', (_m, t) => ({ date: nextWeekday(t, 1) })),
  rule('date', '(?:this\\s+|on\\s+the\\s+|at\\s+the\\s+)?weekend|в\\s+выходные|на\\s+выходных', (_m, t) => ({ date: nextWeekday(t, 6, true) })),
  // Short names alone ("sun", "sat", "wed") are ordinary words too: they need "on" or "next".
  rule('date', `(next\\s+|on\\s+)(${DAY_EN})|(sunday|monday|tuesday|wednesday|thursday|friday|saturday|mon|tues?|thu(?:rs?)?|fri)`, (m, t) =>
    ({ date: onDay(t, dayOf(m[2] ?? m[3]), /^next/i.test(m[1] ?? '')) })),
  rule('date', `(?:в|во|на)\\s+(следующ\\p{L}*\\s+)?(${DAY_RU})`, (m, t) => ({ date: onDay(t, dayOf(m[2]), Boolean(m[1])) })),
  rule('date', `(?:on\\s+)?(\\d{1,2})${ORD}\\s+(?:of\\s+)?(${MON_EN}|${MON_RU})(?:\\s+(\\d{4}))?`, (m, t) => nd(dayMonth(t, num(m[1]), monthOf(m[2]), m[3] ? num(m[3]) : undefined))),
  rule('date', `(?:on\\s+)?(${MON_EN})\\s+(\\d{1,2})${ORD}(?:,?\\s+(\\d{4}))?`, (m, t) => nd(dayMonth(t, num(m[2]), monthOf(m[1]), m[3] ? num(m[3]) : undefined))),
  // Without a year the month needs two digits, so "1.5 kg" stays a number: 26.12, 05.01, 3.01.2027.
  rule('date', '(?:on\\s+)?(\\d{1,2})[./](?:(\\d{1,2})[./](\\d{4}|\\d{2})|(\\d{2}))', (m, t) => {
    const y = m[3] ? (m[3].length === 2 ? 2000 + num(m[3]) : num(m[3])) : undefined
    return nd(dayMonth(t, num(m[1]), num(m[2] ?? m[4]) - 1, y))
  }),
  rule('date', `(?:on\\s+)?the\\s+(\\d{1,2})${ORD}|(\\d{1,2})-?го(?:\\s+числа)?`, (m, t) => nd(nextMonthDay(t, num(m[1] ?? m[2])))),

  // ---------- list and flag ----------
  { kind: 'list', re: /(?<![\p{L}\p{N}])#([\p{L}\p{N}_-]+)/giu, read: (m) => ({ list: m[1] }) },
  { kind: 'flag', re: /(?<=^|\s)!{1,3}(?=\s|$)/gu, read: () => ({ flagged: true }) },
]

function nn(start: number | null): Found | null {
  return start === null ? null : { start }
}
function nd(date: DateKey | null): Found | null {
  return date ? { date } : null
}
/** "fri": the coming Friday. "next fri": Friday of next week (Monday to Sunday). */
const onDay = (today: DateKey, d: number, next: boolean) =>
  next ? addDays(nextWeekday(today, 1), (d + 6) % 7) : nextWeekday(today, d)

function weeklyOn(days: number[], today: DateKey): Found | null {
  const set = [...new Set(days)]
  if (!set.length) return null
  const date = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n)).find((k) => set.includes(weekday(k)))
  return { repeatStart: date, repeat: { freq: 'weekly', interval: 1, days: set.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) } }
}

function everyN(unit: string, n: number): Found | null {
  if (!Number.isFinite(n) || n < 1 || n > 99) return null
  const freq = unit.startsWith('day') ? 'daily' : unit.startsWith('week') ? 'weekly' : unit.startsWith('month') ? 'monthly' : 'yearly'
  return { repeat: { freq, interval: n } }
}

function inN(n: number, unit: string, today: DateKey): Found | null {
  if (!Number.isFinite(n) || n < 1 || n > 365) return null
  const u = unit.toLowerCase()
  if (u.startsWith('d') || u.startsWith('д')) return { date: addDays(today, n) }
  if (u.startsWith('w') || u.startsWith('н')) return { date: addDays(today, n * 7) }
  return { date: addMonths(today, n) }
}

/**
 * @param off where tokens start that you turned back into plain words
 */
export function parseLine(text: string, today: DateKey, off: ReadonlySet<number> = new Set()): Parsed {
  const taken: Token[] = []
  const found: Found = {}
  const free = (from: number, to: number) => taken.every((t) => to <= t.from || from >= t.to)

  for (const r of RULES) {
    r.re.lastIndex = 0
    for (let m = r.re.exec(text); m; m = r.re.exec(text)) {
      const from = m.index
      const to = from + m[0].length
      if (!m[0].trim() || !free(from, to) || off.has(from)) continue
      const f = r.read(m, today)
      if (!f) continue
      // One of each: a second date, time or repeat stays part of the title.
      const clash = (Object.keys(f) as (keyof Found)[]).some((k) => f[k] !== undefined && found[k] !== undefined && k !== 'soft')
      if (clash) continue
      Object.assign(found, f)
      taken.push({ from, to, kind: r.kind })
    }
  }
  taken.sort((a, b) => a.from - b.from)

  let title = ''
  let at = 0
  for (const t of taken) {
    title += text.slice(at, t.from) + ' '
    at = t.to
  }
  title = (title + text.slice(at))
    .replace(/\s+/g, ' ')
    .replace(/(?:^|\s)(?:at|on|в|во|на|from|с)\s*$/iu, '')
    .replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, '')
    .trim()

  const out: Parsed = { title, kind: 'task', tokens: taken }
  if (found.list) out.list = found.list
  if (found.flagged) out.flagged = true
  const exact = found.start !== undefined && !found.soft
  if (found.repeat) out.repeat = found.repeat
  // A typed date wins over a repeat's first date; a time or repeat alone means from today.
  const date = found.date ?? found.repeatStart ?? (found.repeat || found.start !== undefined ? today : undefined)
  if (date) out.date = date
  if (found.start !== undefined) out.time = fromMin(found.start)
  if (exact && date) {
    out.kind = 'event'
    const end = found.end ?? found.start! + (found.length ?? EVENT_MINUTES)
    const over = end <= found.start! || end >= 24 * 60
    out.endTime = fromMin(end % (24 * 60))
    out.endDate = over ? addDays(date, 1) : date
  }
  return out
}

/** "15:00" + 90 → "16:30", for showing an event's end. */
export const plus = (time: string, min: number) => fromMin(toMin(time) + min)
