import { describe, expect, it } from 'vitest'
import { lookFor } from './look'

const at = (h: number, m = 0) => new Date(2027, 0, 4, h, m)

describe('lookFor', () => {
  it('follows the clock on auto', () => {
    expect(lookFor('auto', at(6, 59))).toBe('night')
    expect(lookFor('auto', at(7))).toBe('paper')
    expect(lookFor('auto', at(18, 59))).toBe('paper')
    expect(lookFor('auto', at(19))).toBe('night')
    expect(lookFor('auto', at(0, 30))).toBe('night')
  })
  it('keeps a fixed choice', () => {
    expect(lookFor('paper', at(23))).toBe('paper')
    expect(lookFor('night', at(12))).toBe('night')
  })
})
