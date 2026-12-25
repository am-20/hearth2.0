import { beforeEach, describe, expect, it } from 'vitest'
import { useData } from './store'

describe('store', () => {
  beforeEach(() => useData.setState({ owner: null, records: {}, dirty: [] }))

  it('signals sync on every edit, even to a record not sent yet', () => {
    const id = useData.getState().add('task', { title: 'a' })
    const before = useData.getState().dirty
    useData.getState().update(id, { title: 'b' })
    expect(useData.getState().dirty).not.toBe(before)
    expect(useData.getState().dirty).toEqual([id])
  })
})
