import { create } from 'zustand'
import type { Repeat } from '../cal/repeat'
import type { DateKey } from '../lib/dates'

export type SheetTarget =
  | ({ mode: 'new'; kind: 'event' | 'task'; n: number } & NewOpts)
  | { mode: 'edit'; recId: string; occDate?: DateKey; n: number }

/** What a new item starts with: from a tap on the calendar, or a line typed in Add. */
export interface NewOpts {
  date?: DateKey
  min?: number
  title?: string
  endDate?: DateKey
  endMin?: number
  repeat?: Repeat
  /** A task's list, by the name typed after #. */
  listName?: string
  flagged?: boolean
}

let n = 0
export const useSheet = create<{ target: SheetTarget | null }>()(() => ({ target: null }))

export const openNew = (kind: 'event' | 'task', opts: NewOpts = {}) =>
  useSheet.setState({ target: { mode: 'new', kind, ...opts, n: ++n } })

export const openEdit = (recId: string, occDate?: DateKey) => useSheet.setState({ target: { mode: 'edit', recId, occDate, n: ++n } })

export const closeSheet = () => useSheet.setState({ target: null })
