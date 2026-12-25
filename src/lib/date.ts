const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })
const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

export const formatWeekday = (d: Date) => weekday.format(d)
export const formatDayMonth = (d: Date) => dayMonth.format(d)
export const formatTime = (d: Date) => time.format(d)

/** "just now", "5 min ago", "at 14:05" */
export function ago(ms: number, now = Date.now()) {
  const min = Math.round((now - ms) / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  return `at ${formatTime(new Date(ms))}`
}
