import { ChevronLeft, ChevronRight, Plus, Settings } from 'lucide-react'
import { useRef, useState, type TouchEvent } from 'react'
import { expand, type Occ } from '../cal/model'
import { useCalView, visibleDays, VIEWS } from '../cal/viewState'
import { useData } from '../data/store'
import { addDays, daysInMonth, makeKey, nowMin, parts, startOfWeek, todayKey } from '../lib/dates'
import { go } from '../lib/router'
import { openNew } from '../sheet/sheetState'
import { SyncDot } from '../shell/SyncDot'
import { MonthGrid } from './calendar/MonthGrid'
import { Peek } from './calendar/Peek'
import { TimeGrid } from './calendar/TimeGrid'

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long' })
const dayTitle = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

/** The calendar: events and tasks together, as Day, 3 days, Week or Month. */
export function Today() {
  const { view, anchor, setView, show, shift, goToday } = useCalView()
  const records = useData((s) => s.records)
  const [selected, setSelected] = useState<Occ | null>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)

  const days = view === 'month' ? [] : visibleDays(view, anchor)
  const { year, month0 } = parts(anchor)
  const from = view === 'month' ? startOfWeek(makeKey(year, month0, 1)) : days[0]
  const to = view === 'month' ? addDays(startOfWeek(makeKey(year, month0, daysInMonth(year, month0))), 6) : days[days.length - 1]
  const occs = expand(records, from, to)
  const live = selected && occs.find((o) => o.key === selected.key)

  const title = view === 'day' ? dayTitle.format(new Date(year, month0, parts(anchor).day)) : monthName.format(new Date(year, month0, 1))
  const showsToday = view === 'month' ? todayKey().slice(0, 7) === anchor.slice(0, 7) : days.includes(todayKey())

  const newEvent = () => {
    const base = showsToday ? todayKey() : (days[0] ?? anchor)
    const next = Math.min(23 * 60, (Math.floor(nowMin() / 60) + 1) * 60)
    openNew('event', { date: base, min: showsToday ? next : 9 * 60 })
  }

  // Swipe sideways to move to the next or previous days.
  const onTouchStart = (e: TouchEvent) => {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e: TouchEvent) => {
    const t = touch.current
    touch.current = null
    if (!t) return
    const dx = e.changedTouches[0].clientX - t.x
    const dy = e.changedTouches[0].clientY - t.y
    if (Math.abs(dx) > 70 && Math.abs(dy) < 45) {
      setSelected(null)
      shift(dx < 0 ? 1 : -1)
    }
  }

  return (
    <div className="cal">
      <header className="cal-head">
        <p className="eyebrow">{year}</p>
        <div className="cal-actions">
          <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Previous">
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button type="button" className={`today-btn${showsToday ? ' here' : ''}`} onClick={goToday}>
            Today
          </button>
          <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label="Next">
            <ChevronRight size={22} aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn" onClick={newEvent} aria-label="New event">
            <Plus size={22} aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn head-settings" onClick={() => go('settings')} aria-label="Settings">
            <Settings size={20} strokeWidth={1.8} aria-hidden="true" />
            <SyncDot />
          </button>
        </div>
        <h1 className="cal-title">{title}</h1>
      </header>

      <div className="segmented cal-views" role="radiogroup" aria-label="View">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            role="radio"
            aria-checked={view === v.value}
            className={view === v.value ? 'on' : ''}
            onClick={() => {
              setSelected(null)
              setView(v.value)
            }}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="cal-body" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {view === 'month' ? (
          <MonthGrid anchor={anchor} occs={occs} onOpenDay={(d) => show('day', d)} />
        ) : (
          <TimeGrid
            days={days}
            occs={occs}
            selected={live ? live.key : null}
            onSelect={setSelected}
            onCreate={(day, min) => {
              setSelected(null)
              openNew('event', { date: day, min })
            }}
            onOpenDay={(d) => show('day', d)}
          />
        )}
      </div>

      {live && <Peek occ={live} onClose={() => setSelected(null)} />}
    </div>
  )
}
