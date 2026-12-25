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
