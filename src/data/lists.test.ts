import { beforeEach, describe, expect, it } from 'vitest'
import { listIdFor, listOf, listsOf } from './lists'
import { useData } from './store'
import type { Task } from './types'

const task = (list: string): Task => ({ title: 'Milk', done: false, list, createdAt: 1 })

describe('lists', () => {
  beforeEach(() => useData.setState({ records: {}, dirty: [] }))

  it('finds a list by name whatever the case, and makes it only once', () => {
    const a = listIdFor('Продукты')
    const b = listIdFor('продукты ')
    expect(a.isNew).toBe(true)
    expect(b).toEqual({ id: a.id, isNew: false })
    expect(listsOf(useData.getState().records).map((l) => l.data.name)).toEqual(['Продукты'])
  })

  it('puts a task in its list, and back in the Inbox when the list is gone', () => {
    const { id } = listIdFor('Home')
    expect(listOf(useData.getState().records, task(id))).toBe(id)
    expect(listOf(useData.getState().records, task('inbox'))).toBe('inbox')
    expect(listOf(useData.getState().records, task('no-such-list'))).toBe('inbox')
    useData.getState().remove(id)
    expect(listOf(useData.getState().records, task(id))).toBe('inbox')
  })
})
