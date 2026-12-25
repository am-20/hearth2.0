import { describe, expect, it } from 'vitest'
import { readMeta } from './sync'

describe('readMeta', () => {
  it('reads a saved bookmark', () => {
    expect(readMeta(JSON.stringify({ userId: 'u', cursor: 42, fullAt: 7 }), 'u')).toEqual({ userId: 'u', cursor: 42, fullAt: 7 })
  })
  it("starts over for the old Hearth's sync data", () => {
    const old = JSON.stringify({ userId: 'u', version: 3, dirty: false, base: {} })
    expect(readMeta(old, 'u')).toEqual({ userId: 'u', cursor: 0, fullAt: 0 })
  })
  it('starts over for another account or broken data', () => {
    expect(readMeta(JSON.stringify({ userId: 'x', cursor: 1, fullAt: 1 }), 'u').cursor).toBe(0)
    expect(readMeta('{not json', 'u').cursor).toBe(0)
  })
})
