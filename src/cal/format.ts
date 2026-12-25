import { dateOf, fromMin, type DateKey } from '../lib/dates'
import type { Occ } from './model'

const short = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const dm = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

export const shortDate = (k: DateKey) => short.format(dateOf(k))

/** "Fri 26 Dec · 13:00–14:00", "26 Dec – 2 Jan", "Fri 26 Dec · all day" */
export function when(o: Occ): string {
  if (o.start !== o.end) {
    const a = dm.format(dateOf(o.start)) + (o.startMin !== undefined ? ` ${fromMin(o.startMin)}` : '')
    const b = dm.format(dateOf(o.end)) + (o.endMin !== undefined ? ` ${fromMin(o.endMin)}` : '')
    return `${a} – ${b}`
  }
  if (o.kind === 'task') return `${shortDate(o.start)}${o.startMin !== undefined ? ` · ${fromMin(o.startMin)}` : ''}`
  if (o.startMin === undefined) return `${shortDate(o.start)} · all day`
  return `${shortDate(o.start)} · ${fromMin(o.startMin)}–${fromMin(o.endMin ?? o.startMin)}`
}
