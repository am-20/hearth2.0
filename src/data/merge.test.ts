import { describe, expect, it } from 'vitest'
import { applyRemote, nextStamp } from './merge'
import type { Rec } from './types'

const rec = (id: string, updatedAt: number, title = id): Rec => ({ id, kind: 'task', data: { title }, updatedAt })

describe('applyRemote', () => {
  it('adds records it has not seen', () => {
    const out = applyRemote({}, [], [rec('a', 1)])
    expect(out.records.a.data.title).toBe('a')
  })

  it('takes a newer server copy and drops the pending push', () => {
    const out = applyRemote({ a: rec('a', 1, 'mine') }, ['a'], [rec('a', 2, 'theirs')])
    expect(out.records.a.data.title).toBe('theirs')
    expect(out.dirty).toEqual([])
  })

  it('keeps a newer local edit that is waiting to be sent', () => {
    const out = applyRemote({ a: rec('a', 5, 'mine') }, ['a'], [rec('a', 2, 'theirs')])
    expect(out.records.a.data.title).toBe('mine')
    expect(out.dirty).toEqual(['a'])
  })

  it('treats the same stamp as already in step', () => {
    const out = applyRemote({ a: rec('a', 3, 'same') }, ['a'], [rec('a', 3, 'same')])
    expect(out.dirty).toEqual([])
  })

  it('carries deletions', () => {
    const out = applyRemote({ a: rec('a', 1) }, [], [{ ...rec('a', 2), deleted: true, data: {} }])
    expect(out.records.a.deleted).toBe(true)
  })

  it('leaves other records alone', () => {
    const local = { a: rec('a', 1), b: rec('b', 1) }
    const out = applyRemote(local, ['b'], [rec('a', 2)])
    expect(out.records.b).toBe(local.b)
    expect(out.dirty).toEqual(['b'])
  })
})

describe('nextStamp', () => {
  it('uses the clock', () => expect(nextStamp(100, 200)).toBe(200))
  it('never goes back in time when a clock is behind', () => expect(nextStamp(500, 200)).toBe(501))
  it('works for new records', () => expect(nextStamp(undefined, 200)).toBe(200))
})

describe('applyRemote with records already here', () => {
  it('changes nothing when the server sends what this device has', () => {
    const local = { a: rec('a', 3) }
    expect(applyRemote(local, [], [rec('a', 3)]).records).toBe(local)
  })
})
