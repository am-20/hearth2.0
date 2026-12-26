import { describe, expect, it } from 'vitest'
import type { Rec, Task } from '../data/types'
import { KEEP_DONE, splitInbox } from './inboxRows'

const NOW = 1_800_000_000_000
const t = (id: string, createdAt: number, doneAt?: number): Rec<Task> => ({
  id,
  kind: 'task',
  updatedAt: 1,
  data: { title: id, done: doneAt !== undefined, doneAt, list: 'inbox', createdAt },
})

describe('splitInbox', () => {
  it('keeps a ticked task in its place for a day, then moves it out', () => {
    const tasks = [t('old', 1), t('ticked', 2, NOW - 1000), t('new', 3), t('yesterday', 4, NOW - KEEP_DONE - 1)]
    const { shown, older } = splitInbox(tasks, NOW)
    expect(shown.map((x) => x.id)).toEqual(['new', 'ticked', 'old'])
    expect(older.map((x) => x.id)).toEqual(['yesterday'])
  })
  it('moves out a done task with no time it was done', () => {
    const done = t('a', 1)
    done.data.done = true
    expect(splitInbox([done], NOW).older).toHaveLength(1)
  })
})
