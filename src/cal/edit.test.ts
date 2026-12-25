import { describe, expect, it } from 'vitest'
import type { CalEvent, EventFields } from '../data/types'
import { changeOne, completeRepeating, deleteFrom, splitFuture } from './edit'
import { expand } from './model'
import type { Rec } from '../data/types'

const weekly: CalEvent = {
  title: 'Gym',
  allDay: false,
  start: '2027-01-04',
  startTime: '09:00',
  end: '2027-01-04',
  endTime: '10:00',
  repeat: { freq: 'weekly', interval: 1 },
  createdAt: 0,
}
const fieldsOn = (d: string, patch: Partial<EventFields> = {}): EventFields => ({
  title: 'Gym',
  allDay: false,
  start: d,
  startTime: '09:00',
  end: d,
  endTime: '10:00',
  ...patch,
})
const asRecords = (e: CalEvent) => ({ g: { id: 'g', kind: 'event', data: e as unknown as Record<string, unknown>, updatedAt: 1 } as Rec })

describe('repeating events', () => {
  it('changes only one date', () => {
    const patch = changeOne(weekly, '2027-01-11', fieldsOn('2027-01-11', { startTime: '18:00', endTime: '19:00' }))
    expect(patch.exceptions).toEqual({ '2027-01-11': { startTime: '18:00', endTime: '19:00' } })
    const occs = expand(asRecords({ ...weekly, ...patch }), '2027-01-04', '2027-01-18')
    expect(occs.map((o) => [o.start, o.startMin])).toEqual([
      ['2027-01-04', 540],
      ['2027-01-11', 1080],
      ['2027-01-18', 540],
    ])
  })

  it('splits off future dates', () => {
    const out = splitFuture(weekly, '2027-01-18', fieldsOn('2027-01-18', { title: 'Gym, new plan' }), weekly.repeat)!
    const old = { ...weekly, ...out.old }
    expect(old.repeat?.until).toBe('2027-01-17')
    const records = { ...asRecords(old), n: { id: 'n', kind: 'event', data: out.fresh as unknown as Record<string, unknown>, updatedAt: 1 } as Rec }
    expect(expand(records, '2027-01-04', '2027-01-25').map((o) => o.title)).toEqual(['Gym', 'Gym', 'Gym, new plan', 'Gym, new plan'])
  })

  it('treats "future" from the first date as changing everything', () => {
    expect(splitFuture(weekly, '2027-01-04', fieldsOn('2027-01-04'), weekly.repeat)).toBeNull()
  })

  it('deletes one date or all after it', () => {
    const one = { ...weekly, ...deleteFrom(weekly, '2027-01-11', 'this') }
    expect(expand(asRecords(one), '2027-01-04', '2027-01-18').map((o) => o.start)).toEqual(['2027-01-04', '2027-01-18'])
    const after = { ...weekly, ...deleteFrom(weekly, '2027-01-11', 'future') }
    expect(expand(asRecords(after), '2027-01-04', '2027-02-28').map((o) => o.start)).toEqual(['2027-01-04'])
    expect(deleteFrom(weekly, '2027-01-04', 'future')).toBeNull()
  })

  it('shows events that run over several days on each day', () => {
    const trip: CalEvent = { title: 'Trip', allDay: true, start: '2027-01-30', end: '2027-02-02', createdAt: 0 }
    expect(expand(asRecords(trip), '2027-02-01', '2027-02-07').map((o) => o.title)).toEqual(['Trip'])
  })
})

describe('repeating tasks', () => {
  it('moves to the next date and keeps a done copy', () => {
    const out = completeRepeating({ title: 'Капли', done: false, list: 'inbox', createdAt: 0, date: '2027-01-04', repeat: { freq: 'daily', interval: 1 } })!
    expect(out.next.date).toBe('2027-01-05')
    expect(out.copy.done).toBe(true)
    expect(out.copy.date).toBe('2027-01-04')
  })
  it('counts "after done" from today', () => {
    const out = completeRepeating(
      { title: 'Order', done: false, list: 'inbox', createdAt: 0, date: '2027-01-04', repeat: { freq: 'weekly', interval: 10, afterDone: true } },
      '2027-01-20',
    )!
    expect(out.next.date).toBe('2027-03-31')
  })
  it('finishes when the series has ended', () => {
    expect(completeRepeating({ title: 'x', done: false, list: 'inbox', createdAt: 0, date: '2027-01-04', repeat: { freq: 'daily', interval: 1, until: '2027-01-04' } })).toBeNull()
  })
})

describe('review fixes', () => {
  const roundTrip = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

  it('keeps a field cleared on one date after saving and loading', () => {
    const withPlace: CalEvent = { ...weekly, location: 'Office', travel: 15 }
    const patch = changeOne(withPlace, '2027-01-11', fieldsOn('2027-01-11'))
    const saved = roundTrip({ ...withPlace, ...patch })
    const occ = expand(asRecords(saved), '2027-01-11', '2027-01-11')[0]
    expect(occ.location).toBeFalsy()
    expect(occ.travel).toBeFalsy()
    // Untouched dates keep the series' place.
    expect(expand(asRecords(saved), '2027-01-18', '2027-01-18')[0].location).toBe('Office')
  })

  it('shows a date moved into a week that its original date is not in', () => {
    const patch = changeOne(weekly, '2027-01-18', fieldsOn('2027-01-15'))
    const e = { ...weekly, ...patch }
    expect(expand(asRecords(e), '2027-01-11', '2027-01-17').map((o) => o.start)).toEqual(['2027-01-11', '2027-01-15'])
    expect(expand(asRecords(e), '2027-01-18', '2027-01-24').map((o) => o.start)).toEqual([])
  })

  it('drops one-off changes that no longer fall on the new series', () => {
    const mondays: CalEvent = { ...weekly, exceptions: { '2027-02-01': { deleted: true }, '2027-02-08': { title: 'Gym late' } } }
    const tuesdays = { freq: 'weekly' as const, interval: 1, days: [2] }
    const out = splitFuture(mondays, '2027-01-18', fieldsOn('2027-01-19'), tuesdays)!
    expect(out.fresh.exceptions).toEqual({})
    const same = splitFuture(mondays, '2027-01-18', fieldsOn('2027-01-18', { title: 'New' }), weekly.repeat)!
    expect(Object.keys(same.fresh.exceptions ?? {})).toEqual(['2027-02-01', '2027-02-08'])
  })

  it('moves an overdue repeating task past today in one tick', () => {
    const t = { title: 'Капли', done: false, list: 'inbox', createdAt: 0, date: '2027-01-01', repeat: { freq: 'daily' as const, interval: 1 } }
    expect(completeRepeating(t, '2027-01-04')!.next.date).toBe('2027-01-05')
    const counted = { ...t, repeat: { ...t.repeat, count: 10 } }
    expect(completeRepeating(counted, '2027-01-04')!.next.repeat?.count).toBe(6)
    expect(completeRepeating({ ...t, repeat: { ...t.repeat, count: 3 } }, '2027-01-04')).toBeNull()
  })
})
