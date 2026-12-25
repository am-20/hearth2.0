import { create } from 'zustand'
import { addDays, addMonths, startOfWeek, todayKey, type DateKey } from '../lib/dates'

export type CalView = 'day' | '3day' | 'week' | 'month'
export const VIEWS: { value: CalView; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: '3day', label: '3 Days' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

const KEY = 'hearth-cal-view'

function firstView(): CalView {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'day' || v === '3day' || v === 'week' || v === 'month') return v
  } catch {
    // Use the default.
  }
  return window.matchMedia('(min-width: 900px)').matches ? 'week' : '3day'
}

interface CalViewState {
  view: CalView
  anchor: DateKey
  setView: (view: CalView) => void
  show: (view: CalView, anchor: DateKey) => void
  shift: (dir: 1 | -1) => void
  goToday: () => void
}

export const useCalView = create<CalViewState>()((set, get) => ({
  view: firstView(),
  anchor: todayKey(),
  setView(view) {
    try {
      localStorage.setItem(KEY, view)
    } catch {
      // Not remembered.
    }
    set({ view })
  },
  show(view, anchor) {
    get().setView(view)
    set({ anchor })
  },
  shift(dir) {
    const { view, anchor } = get()
    if (view === 'month') set({ anchor: addMonths(anchor, dir) })
    else set({ anchor: addDays(anchor, dir * (view === 'day' ? 1 : view === '3day' ? 3 : 7)) })
  },
  goToday: () => set({ anchor: todayKey() }),
}))

export function visibleDays(view: CalView, anchor: DateKey): DateKey[] {
  if (view === 'day') return [anchor]
  if (view === '3day') return [anchor, addDays(anchor, 1), addDays(anchor, 2)]
  const monday = startOfWeek(anchor)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}
