import { describe as group, expect, it } from 'vitest'
import { afterDoneNext, describe, nextAfter, occurrences, presetOf, presetRule, followStart, type Repeat } from './repeat'

const range = (start: string, r: Repeat | undefined, from = '2027-01-01', to = '2027-12-31') => occurrences(start, r, from, to)

group('occurrences', () => {
  it('handles a one-off', () => {
    expect(range('2027-03-04', undefined)).toEqual(['2027-03-04'])
    expect(range('2026-03-04', undefined)).toEqual([])
  })

  it('repeats every N days', () => {
    expect(range('2027-01-01', { freq: 'daily', interval: 3 }, '2027-01-01', '2027-01-10')).toEqual(['2027-01-01', '2027-01-04', '2027-01-07', '2027-01-10'])
  })

  it('repeats on chosen weekdays every other week', () => {
    // Mon 4 Jan 2027
    const r: Repeat = { freq: 'weekly', interval: 2, days: [1, 5] }
    expect(range('2027-01-04', r, '2027-01-01', '2027-01-31')).toEqual(['2027-01-04', '2027-01-08', '2027-01-18', '2027-01-22'])
  })

  it('treats Sunday as the end of the week', () => {
    const r: Repeat = { freq: 'weekly', interval: 2, days: [0, 1] }
    expect(range('2027-01-04', r, '2027-01-01', '2027-01-24')).toEqual(['2027-01-04', '2027-01-10', '2027-01-18', '2027-01-24'])
  })

  it('does every weekday', () => {
    expect(range('2027-01-01', presetRule('Every Weekday', '2027-01-01'), '2027-01-01', '2027-01-07')).toEqual(['2027-01-01', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'])
  })

  it('skips months without the date, like Apple', () => {
    expect(range('2027-01-31', { freq: 'monthly', interval: 1, monthDays: [31] }, '2027-01-01', '2027-06-30')).toEqual(['2027-01-31', '2027-03-31', '2027-05-31'])
  })

  it('does the last Friday of the month', () => {
    const r: Repeat = { freq: 'monthly', interval: 1, pos: -1, posDay: 5 }
    expect(range('2027-01-29', r, '2027-01-01', '2027-04-30')).toEqual(['2027-01-29', '2027-02-26', '2027-03-26', '2027-04-30'])
  })

  it('does the first weekday of the month', () => {
    const r: Repeat = { freq: 'monthly', interval: 1, pos: 1, posDay: 'weekday' }
    // 1 May 2027 is a Saturday, so the first weekday is Monday 3 May.
    expect(range('2027-04-01', r, '2027-04-01', '2027-05-31')).toEqual(['2027-04-01', '2027-05-03'])
  })

  it('does yearly, including 29 February', () => {
    expect(range('2024-02-29', { freq: 'yearly', interval: 1 }, '2024-01-01', '2032-12-31')).toEqual(['2024-02-29', '2028-02-29', '2032-02-29'])
  })

  it('does the first Sunday of May every year', () => {
    const r: Repeat = { freq: 'yearly', interval: 1, months: [5], pos: 1, posDay: 0 }
    expect(range('2027-05-02', r, '2027-01-01', '2029-12-31')).toEqual(['2027-05-02', '2028-05-07', '2029-05-06'])
  })

  it('ends on a date', () => {
    expect(range('2027-01-01', { freq: 'daily', interval: 1, until: '2027-01-03' })).toEqual(['2027-01-01', '2027-01-02', '2027-01-03'])
  })

  it('ends after a number of times, counted from the start', () => {
    const r: Repeat = { freq: 'weekly', interval: 1, count: 3 }
    expect(range('2026-12-28', r, '2027-01-01', '2027-12-31')).toEqual(['2027-01-04', '2027-01-11'])
  })

  it('keeps going for endless series that began years ago', () => {
    const got = range('2019-03-15', { freq: 'monthly', interval: 1 }, '2027-01-01', '2027-03-31')
    expect(got).toEqual(['2027-01-15', '2027-02-15', '2027-03-15'])
  })
})

group('next dates', () => {
  it('finds the next one', () => {
    expect(nextAfter('2027-01-04', { freq: 'weekly', interval: 1 }, '2027-01-04')).toBe('2027-01-11')
    expect(nextAfter('2027-01-01', { freq: 'yearly', interval: 1 }, '2027-06-01')).toBe('2028-01-01')
  })
  it('knows when a series has ended', () => {
    expect(nextAfter('2027-01-04', { freq: 'weekly', interval: 1, count: 2 }, '2027-01-11')).toBeNull()
  })
  it('counts "after done" from the day it was done', () => {
    expect(afterDoneNext({ freq: 'weekly', interval: 10 }, '2027-03-01')).toBe('2027-05-10')
    expect(afterDoneNext({ freq: 'monthly', interval: 1 }, '2027-01-31')).toBe('2027-02-28')
  })
})

group('presets and words', () => {
  it('recognises presets', () => {
    expect(presetOf(undefined, '2027-01-04')).toBe('Never')
    expect(presetOf({ freq: 'weekly', interval: 1, days: [1] }, '2027-01-04')).toBe('Every Week')
    expect(presetOf({ freq: 'weekly', interval: 2 }, '2027-01-04')).toBe('Every 2 Weeks')
    expect(presetOf({ freq: 'monthly', interval: 1 }, '2027-01-04')).toBe('Every Month')
    expect(presetOf({ freq: 'weekly', interval: 1, days: [1, 3] }, '2027-01-04')).toBe('Custom')
  })
  it('describes rules', () => {
    expect(describe({ freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] }, '2027-01-04')).toBe('Every weekday')
    expect(describe({ freq: 'weekly', interval: 2, days: [5, 1] }, '2027-01-04')).toBe('Every 2 weeks on Monday and Friday')
    expect(describe({ freq: 'monthly', interval: 1, pos: -1, posDay: 5 }, '2027-01-29')).toBe('Every month on the last Friday')
    expect(describe({ freq: 'monthly', interval: 1, monthDays: [1, 15] }, '2027-01-01')).toBe('Every month on the 1st and 15th')
    expect(describe({ freq: 'yearly', interval: 1, months: [5], pos: 1, posDay: 0 }, '2027-05-02')).toBe('Every year on the first Sunday of May')
    expect(describe({ freq: 'weekly', interval: 10, afterDone: true }, '2027-01-04')).toBe('Every 10 weeks after done')
    expect(describe({ freq: 'daily', interval: 3 }, '2027-01-04')).toBe('Every 3 days')
  })
})

group('followStart', () => {
  it('moves a preset to the new start date', () => {
    const r = presetRule('Every Week', '2027-01-04')!
    expect(followStart(r, '2027-01-04', '2027-01-05')?.days).toEqual([2])
    expect(followStart(presetRule('Every Month', '2027-01-04'), '2027-01-04', '2027-01-20')?.monthDays).toEqual([20])
  })
  it('keeps custom rules and the end', () => {
    const custom = { freq: 'weekly' as const, interval: 1, days: [1, 3] }
    expect(followStart(custom, '2027-01-04', '2027-01-05')).toBe(custom)
    expect(followStart({ ...presetRule('Every Day', '2027-01-04')!, count: 5 }, '2027-01-04', '2027-01-06')?.count).toBe(5)
  })
})
