import { ofKind, useData } from './store'
import type { Records } from './merge'
import type { Task, TaskList } from './types'

/** The list's id for a name typed after #, making the list if it's new. */
export function listIdFor(name: string): { id: string; isNew: boolean } {
  const want = name.trim().toLocaleLowerCase()
  const found = ofKind<TaskList>(useData.getState().records, 'list').find((l) => l.data.name.trim().toLocaleLowerCase() === want)
  if (found) return { id: found.id, isNew: false }
  return { id: useData.getState().add<TaskList>('list', { name: name.trim(), createdAt: Date.now() }), isNew: true }
}

/** The lists, oldest first, for tabs along the top of the Inbox. */
export const listsOf = (records: Records) => ofKind<TaskList>(records, 'list').sort((a, b) => a.data.createdAt - b.data.createdAt)

/** The list a task is in; 'inbox' when it has none or its list was deleted. */
export function listOf(records: Records, t: Task): string {
  const l = t.list && t.list !== 'inbox' ? records[t.list] : undefined
  return l && !l.deleted && l.kind === 'list' ? l.id : 'inbox'
}
