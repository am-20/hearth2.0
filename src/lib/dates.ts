/** Calendar dates as "YYYY-MM-DD" strings in local time, and times as minutes after midnight. */
export type DateKey = string

const pad = (n: number) => String(n).padStart(2, '0')

export const keyOf = (d: Date): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function dateOf(k: DateKey): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const todayKey = () => keyOf(new Date())

export function addDays(k: DateKey, n: number): DateKey {
  const d = dateOf(k)
  d.setDate(d.getDate() + n)
  return keyOf(d)
}

/** Whole days from a to b. */
export const diffDays = (a: DateKey, b: DateKey) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / 86_400_000)

/** 0 = Sunday … 6 = Saturday */
export const weekday = (k: DateKey) => dateOf(k).getDay()

/** The Monday of the week holding this date. */
export const startOfWeek = (k: DateKey) => addDays(k, -((weekday(k) + 6) % 7))

export const daysInMonth = (year: number, month0: number) => new Date(year, month0 + 1, 0).getDate()

export const makeKey = (year: number, month0: number, day: number) => keyOf(new Date(year, month0, day))

export const parts = (k: DateKey) => {
  const [y, m, d] = k.split('-').map(Number)
  return { year: y, month0: m - 1, day: d }
}

/** Moves by whole months, keeping the day where the month allows it. */
export function addMonths(k: DateKey, n: number): DateKey {
  const { year, month0, day } = parts(k)
  const target = new Date(year, month0 + n, 1)
  return makeKey(target.getFullYear(), target.getMonth(), Math.min(day, daysInMonth(target.getFullYear(), target.getMonth())))
}

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

export const fromMin = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`

export const nowMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes()
