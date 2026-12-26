import type { Occ } from '../../cal/model'
import { addDays, daysInMonth, makeKey, parts, startOfWeek, todayKey, type DateKey } from '../../lib/dates'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** The month with every title in its day; a busy day makes its week taller instead of hiding things. */
export function MonthGrid({ anchor, occs, onOpenDay }: { anchor: DateKey; occs: Occ[]; onOpenDay: (d: DateKey) => void }) {
  const { year, month0 } = parts(anchor)
  const first = makeKey(year, month0, 1)
  const last = makeKey(year, month0, daysInMonth(year, month0))
  const start = startOfWeek(first)
  const end = addDays(startOfWeek(last), 6)
  const days: DateKey[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d)
  const today = todayKey()

  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7))

  return (
    <div className="mg">
      <div className="mg-row mg-head">
        {WEEKDAYS.map((w, i) => (
          <div key={i} className="mg-wd">
            {w}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className="mg-row">
          {week.map((d) => {
        const items = occs.filter((o) => o.start <= d && o.end >= d)
        const out = parts(d).month0 !== month0
        return (
          <div
            key={d}
            role="button"
            tabIndex={0}
            aria-label={`Open ${d}`}
            className={`mg-cell${out ? ' out' : ''}${d === today ? ' today' : ''}`}
            onClick={() => onOpenDay(d)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onOpenDay(d)
              }
            }}
          >
            <b>{parts(d).day}</b>
            {items.map((o) => (
              <span key={o.key} className={`mg-item ${o.kind}${o.done ? ' done' : ''}`} data-sphere={o.sphere ?? undefined}>
                {o.title}
              </span>
            ))}
          </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
