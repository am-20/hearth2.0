import { showToast } from '../shell/toast'
import { shortDate } from './format'
import { useData } from '../data/store'
import type { CalEvent, Task } from '../data/types'
import { completeRepeating, deleteFrom, type Scope } from './edit'

/** Ticks or unticks a task. A repeating one moves to its next date, like Reminders. */
export function toggleTask(id: string) {
  const { records, update, add } = useData.getState()
  const rec = records[id]
  if (!rec || rec.deleted) return
  const t = rec.data as unknown as Task
  if (t.done) {
    update<Task>(id, { done: false, doneAt: undefined })
    return
  }
  const step = completeRepeating(t)
  if (step) {
    add<Task>('task', step.copy)
    update<Task>(id, step.next)
  } else {
    update<Task>(id, { done: true, doneAt: Date.now() })
  }
}

/** Deletes a task or event; for one date of a repeating event, the scope says how much. */
export function deleteItem(id: string, occDate?: string, scope: Scope = 'this') {
  const { records, update, remove } = useData.getState()
  const rec = records[id]
  if (!rec || rec.deleted) return
  if (rec.kind !== 'event' || !occDate) {
    remove(id)
    return
  }
  const patch = deleteFrom(rec.data as unknown as CalEvent, occDate, scope)
  if (patch) update<CalEvent>(id, patch)
  else remove(id)
}

/** Gives a task a date (or a new one), with Undo. */
export function moveTask(id: string, date: string) {
  const { records, update } = useData.getState()
  const rec = records[id]
  if (!rec || rec.deleted || rec.kind !== 'task') return
  const before = rec.data as unknown as Task
  update<Task>(id, { date })
  showToast(`Moved “${before.title}” to ${shortDate(date)}`, () => update<Task>(id, { date: before.date }))
}

/** Puts a task in another list ('inbox' for none), with Undo. */
export function moveToList(id: string, list: string, listName: string) {
  const { records, update } = useData.getState()
  const rec = records[id]
  if (!rec || rec.deleted || rec.kind !== 'task') return
  const before = rec.data as unknown as Task
  if (before.list === list) return
  update<Task>(id, { list })
  showToast(`Moved “${before.title}” to ${listName}`, () => update<Task>(id, { list: before.list }))
}

/** Deletes a task, with Undo. */
export function deleteTask(id: string) {
  const { records, remove, restore } = useData.getState()
  const rec = records[id]
  if (!rec || rec.deleted) return
  const { kind, data } = rec
  remove(id)
  showToast(`Deleted “${String(data.title ?? '')}”`, () => restore(id, kind, data))
}
