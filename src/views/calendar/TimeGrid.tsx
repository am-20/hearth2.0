import { Check } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { toggleTask } from '../../cal/actions'
import { placeSideBySide } from '../../cal/layout'
import { segmentOn, type Occ } from '../../cal/model'
import { dateOf, fromMin, nowMin, todayKey, type DateKey } from '../../lib/dates'
import { useMinute, useToday } from '../../lib/useToday'

const HOUR = 52
const FOLD_END = 7 * 60
const FOLD_H = 30

const dayLetter = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })

/** Day, 3 days or week: all 24 hours, with an empty night folded into one row. */
export function TimeGrid({
  days,
  occs,
  selected,
  onSelect,
  onCreate,
  onOpenDay,
}: {
  days: DateKey[]
  occs: Occ[]
  selected: string | null
  onSelect: (o: Occ) => void
  onCreate: (day: DateKey, min: number) => void
  onOpenDay: (day: DateKey) => void
}) {
  useToday()
  const today = todayKey()
  const now = useMinute()
  const scroller = useRef<HTMLDivElement>(null)
  const [openNight, setOpenNight] = useState(false)

  const allDay = days.map((d) => occs.filter((o) => o.allDay && o.start <= d && o.end >= d))
  const timed = days.map((d) =>
    placeSideBySide(
      occs.flatMap((o) => {
        const seg = segmentOn(o, d)
        return seg ? [{ item: o, from: seg.from, to: seg.to }] : []
      }),
    ),
  )
  const nightBusy = timed.some((col) => col.some((p) => p.from < FOLD_END))
  const fold = !openNight && !nightBusy && !(days.includes(today) && now < FOLD_END)

  const y = useMemo(
    () => (min: number) => (fold ? (min <= FOLD_END ? (FOLD_H * min) / FOLD_END : FOLD_H + ((min - FOLD_END) / 60) * HOUR) : (min / 60) * HOUR),
    [fold],
  )
  const minAt = (px: number) => (fold ? FOLD_END + ((px - FOLD_H) / HOUR) * 60 : (px / HOUR) * 60)
  const height = y(24 * 60)
  const hours = Array.from({ length: 24 }, (_, h) => h).filter((h) => !fold || h >= 7)

  // Open at the current time (or 08:00 on other days).
  const first = days[0]
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const focus = days.includes(todayKey()) ? nowMin() : 8 * 60
    el.scrollTop = Math.max(0, y(focus) - HOUR * 1.5)
    // Only when the shown days change, not on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first, days.length])

  const create = (day: DateKey) => (e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    const px = e.nativeEvent.offsetY
    if (fold && px < FOLD_H) {
      setOpenNight(true)
      return
    }
    const min = Math.max(0, Math.min(23 * 60 + 30, Math.floor(minAt(px) / 30) * 30))
    onCreate(day, min)
  }

  const wide = days.length === 1
  return (
    <div className="tg" style={{ ['--n' as string]: days.length }}>
      <div className="tg-head">
        <span />
        {days.map((d) => (
          <button key={d} type="button" className={`tg-day${d === today ? ' today' : ''}`} onClick={() => onOpenDay(d)}>
            <span>{dayLetter.format(dateOf(d))}</span>
            <b>{dateOf(d).getDate()}</b>
          </button>
        ))}
      </div>

      {allDay.some((l) => l.length) && (
        <div className="tg-allday">
          <span className="tg-gutter-label">all-day</span>
          {allDay.map((list, i) => (
            <div key={days[i]} className="tg-allday-col">
              {list.map((o) => (
                <Chip key={o.key} o={o} selected={selected === o.key} onSelect={onSelect} />
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="tg-body" ref={scroller}>
        <div className="tg-canvas" style={{ height }}>
          {hours.map((h) => (
            <div key={h} className="tg-hour" style={{ top: y(h * 60) }}>
              <span>{h === 0 ? '' : `${String(h).padStart(2, '0')}:00`}</span>
            </div>
          ))}
          {fold && (
            <button type="button" className="tg-fold" style={{ height: FOLD_H }} onClick={() => setOpenNight(true)}>
              00:00 – 07:00 · nothing planned
            </button>
          )}
          <span />
          {days.map((d, i) => (
            <div key={d} className="tg-col" onClick={create(d)}>
              {timed[i].map((p) => {
                const o = p.item
                const top = y(p.from)
                const h = Math.max(y(p.to) - top, 20)
                const style = {
                  top,
                  height: h - 2,
                  left: `calc(${(100 / p.cols) * p.col}% + 1px)`,
                  width: `calc(${100 / p.cols}% - 3px)`,
                }
                return (
                  <div key={o.key + d} className="tg-block-wrap" data-sphere={o.sphere ?? undefined}>
                    {o.travel && d === o.start ? (
                      <div className="tg-travel" style={{ ...style, top: y(Math.max(0, p.from - o.travel)), height: Math.max(0, top - y(Math.max(0, p.from - o.travel))) }} />
                    ) : null}
                    <button
                      type="button"
                      className={`tg-block ${o.kind}${o.done ? ' done' : ''}${selected === o.key ? ' sel' : ''}`}
                      style={style}
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelect(o)
                      }}
                    >
                      {o.kind === 'task' && <TickDot o={o} />}
                      <span className="tg-title">{o.title}</span>
                      {(wide || h > 46) && o.kind === 'event' && (
                        <span className="tg-time">
                          {fromMin(p.from)}
                          {o.location && wide ? ` · ${o.location}` : ''}
                        </span>
                      )}
                    </button>
                  </div>
                )
              })}
              {d === today && <div className="tg-now" style={{ top: y(now) }} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function TickDot({ o }: { o: Occ }) {
  return (
    <span
      role="checkbox"
      aria-checked={Boolean(o.done)}
      aria-label={o.done ? 'Mark as not done' : 'Complete'}
      tabIndex={0}
      className="mini-tick"
      onClick={(e) => {
        e.stopPropagation()
        toggleTask(o.recId)
      }}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault()
          e.stopPropagation()
          toggleTask(o.recId)
        }
      }}
    >
      {o.done && <Check size={9} strokeWidth={3.5} aria-hidden="true" />}
    </span>
  )
}

export function Chip({ o, selected, onSelect }: { o: Occ; selected: boolean; onSelect: (o: Occ) => void }) {
  return (
    <button
      type="button"
      className={`chip ${o.kind}${o.done ? ' done' : ''}${o.overdue ? ' overdue' : ''}${selected ? ' sel' : ''}`}
      data-sphere={o.sphere ?? undefined}
      onClick={() => onSelect(o)}
    >
      {o.kind === 'task' && <TickDot o={o} />}
      <span>{o.title}</span>
    </button>
  )
}
