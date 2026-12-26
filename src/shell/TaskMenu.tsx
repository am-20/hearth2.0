import { CalendarArrowUp, Check, ChevronLeft, ChevronRight, ListTodo, Sun, Sunrise, Trash2, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { deleteTask, moveTask, moveToList } from '../cal/actions'
import { shortDate } from '../cal/format'
import { listOf, listsOf } from '../data/lists'
import { useData } from '../data/store'
import type { Task } from '../data/types'
import { addDays, keyOf, weekday } from '../lib/dates'
import { useToday } from '../lib/useToday'
import { closeTaskMenu, showListsScreen, useTaskMenu } from './taskMenu'

const MENU_W = 260
const nextMonday = (today: string) => addDays(today, ((8 - weekday(today)) % 7) || 7)

/** The menu for a task: long-press on a phone, right-click on a computer. */
export function TaskMenu() {
  const { id, at, rect, screen } = useTaskMenu()
  const downOnBackdrop = useRef(false)
  const records = useData((s) => s.records)
  const today = keyOf(useToday())
  const panel = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const [liftTop, setLiftTop] = useState<number | null>(null)
  const rec = id ? records[id] : undefined
  const task = rec && !rec.deleted && rec.kind === 'task' ? (rec.data as unknown as Task) : null
  const small = Boolean(at) && window.matchMedia('(min-width: 900px)').matches

  useEffect(() => {
    if (!id) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeTaskMenu()
    window.addEventListener('keydown', onKey)
    // For the keyboard on a computer; on a phone the focus ring would look like a choice already made.
    if (small) panel.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
    return () => window.removeEventListener('keydown', onKey)
  }, [id, screen, small])
  // Keep a right-click menu inside the window.
  useLayoutEffect(() => {
    if (!small || !at || !panel.current) return setPos(null)
    const h = panel.current.offsetHeight
    setPos({ left: Math.max(8, Math.min(at.x, window.innerWidth - MENU_W - 8)), top: Math.max(8, Math.min(at.y, window.innerHeight - h - 8)) })
  }, [small, at, screen, id])
  // The lifted task stays where it was, unless the sheet would cover it: then it rises just above.
  useLayoutEffect(() => {
    if (!rect || !panel.current) return setLiftTop(null)
    const sheetTop = small ? Infinity : panel.current.getBoundingClientRect().top
    setLiftTop(Math.max(8, Math.min(rect.top, sheetTop - rect.height - 16)))
  }, [rect, small, screen, id])

  if (!id || !task) return null
  const lists = listsOf(records)
  const inList = listOf(records, task)
  const act = (f: () => void) => () => {
    closeTaskMenu()
    f()
  }
  const dates: [string, string, LucideIcon][] = [
    ['Today', today, Sun],
    ['Tomorrow', addDays(today, 1), Sunrise],
    ['Next week', nextMonday(today), CalendarArrowUp],
  ]

  return (
    <div className={`menu-layer${small ? ' small' : ''}`}>
      <div
        className="menu-backdrop"
        // Only a tap that starts on the backdrop closes it: the finger that long-pressed
        // lifts over it, and its click must not close the menu it just opened.
        onPointerDown={() => (downOnBackdrop.current = true)}
        onClick={() => {
          if (downOnBackdrop.current) closeTaskMenu()
          downOnBackdrop.current = false
        }}
      />
      {rect && liftTop !== null && (
        <div
          className={`menu-lift${task.done ? ' done' : ''}`}
          aria-hidden="true"
          style={{ top: liftTop, left: rect.left - 12, width: rect.width + 24, height: rect.height }}
        >
          <span className="tick" aria-pressed={task.done}>
            <Check size={14} strokeWidth={3} />
          </span>
          <span className="menu-lift-title">
            {task.flagged && <span className="row-flag">! </span>}
            {task.title}
          </span>
        </div>
      )}
      <div
        ref={panel}
        className="menu"
        role="menu"
        aria-label={`“${task.title}”`}
        style={small ? (pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }) : undefined}
      >
        {!small && <div className="menu-title">{task.title}</div>}
        {screen === 'main' ? (
          <>
            {dates.map(([label, date, Icon]) => (
              <button key={label} type="button" role="menuitem" className="menu-item" onClick={act(() => moveTask(id, date))}>
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
                <span className="menu-note">{shortDate(date)}</span>
              </button>
            ))}
            <button type="button" role="menuitem" className="menu-item" onClick={() => showListsScreen('lists')}>
              <ListTodo size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>Move to list…</span>
              <ChevronRight size={16} className="menu-note" aria-hidden="true" />
            </button>
            <div className="menu-line" />
            <button type="button" role="menuitem" className="menu-item danger" onClick={act(() => deleteTask(id))}>
              <Trash2 size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>Delete</span>
            </button>
          </>
        ) : (
          <>
            <button type="button" className="menu-item menu-back" onClick={() => showListsScreen('main')}>
              <ChevronLeft size={18} aria-hidden="true" />
              <span>Move to list</span>
            </button>
            <div className="menu-line" />
            {[{ id: 'inbox', name: 'Inbox' }, ...lists.map((l) => ({ id: l.id, name: l.data.name }))].map((l) => (
              <button
                key={l.id}
                type="button"
                role="menuitemradio"
                aria-checked={inList === l.id}
                className="menu-item"
                onClick={act(() => moveToList(id, l.id, l.name))}
              >
                <span className="menu-check">{inList === l.id && <Check size={16} strokeWidth={2.4} aria-hidden="true" />}</span>
                <span>{l.name}</span>
              </button>
            ))}
            {lists.length === 0 && <p className="menu-empty">Make a list by adding “#name” to a line.</p>}
          </>
        )}
        {!small && (
          <button type="button" className="menu-item menu-cancel" onClick={closeTaskMenu}>
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
