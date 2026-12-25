import { create } from 'zustand'
import type { DateKey } from '../lib/dates'

export type SheetTarget =
  | { mode: 'new'; kind: 'event' | 'task'; date?: DateKey; min?: number; title?: string; n: number }
  | { mode: 'edit'; recId: string; occDate?: DateKey; n: number }

let n = 0
export const useSheet = create<{ target: SheetTarget | null }>()(() => ({ target: null }))

export const openNew = (kind: 'event' | 'task', opts: { date?: DateKey; min?: number; title?: string } = {}) =>
  useSheet.setState({ target: { mode: 'new', kind, ...opts, n: ++n } })

export const openEdit = (recId: string, occDate?: DateKey) => useSheet.setState({ target: { mode: 'edit', recId, occDate, n: ++n } })

export const closeSheet = () => useSheet.setState({ target: null })
