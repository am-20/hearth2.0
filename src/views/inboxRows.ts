import type { Rec, Task } from '../data/types'

/** Ticked tasks stay in place, crossed out, for a day; then they leave the list. */
export const KEEP_DONE = 24 * 60 * 60 * 1000

export function splitInbox(tasks: Rec<Task>[], now = Date.now()): { shown: Rec<Task>[]; older: Rec<Task>[] } {
  const recent = (t: Rec<Task>) => !t.data.done || (t.data.doneAt ?? 0) > now - KEEP_DONE
  return {
    shown: tasks.filter(recent).sort((a, b) => b.data.createdAt - a.data.createdAt),
    older: tasks.filter((t) => !recent(t)).sort((a, b) => (b.data.doneAt ?? 0) - (a.data.doneAt ?? 0)),
  }
}
