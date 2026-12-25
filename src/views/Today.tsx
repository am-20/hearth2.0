import { CalendarDays } from 'lucide-react'
import { formatDayMonth, formatWeekday } from '../lib/date'
import { useToday } from '../lib/useToday'
import { ViewHead } from '../shell/Shell'

export function Today() {
  const now = useToday()
  return (
    <>
      <ViewHead eyebrow={formatWeekday(now)} title={formatDayMonth(now)} />
      <section className="empty">
        <CalendarDays size={28} strokeWidth={1.6} aria-hidden="true" />
        <h2>Your calendar comes next</h2>
        <p>Day, 3 days, week and month, with events and tasks on one timeline, plus the import from Apple Calendar.</p>
      </section>
    </>
  )
}
