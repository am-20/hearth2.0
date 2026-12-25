import { describe, expect, it } from 'vitest'
import type { Rec } from '../data/types'
import { addDays, diffDays, keyOf } from '../lib/dates'
import { readIcs } from './ics'
import { expand } from './model'

const pad = (n: number) => String(n).padStart(2, '0')
/** What a moment in UTC looks like on this machine, whatever its time zone. */
const local = (iso: string) => {
  const d = new Date(iso)
  return { date: keyOf(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }
}

const cal = (name: string, ...events: string[]) =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Apple Inc.//macOS 15.2//EN',
    `X-WR-CALNAME:${name}`,
    'X-WR-TIMEZONE:Asia/Almaty',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Almaty',
    'BEGIN:STANDARD',
    'DTSTART:20240301T000000',
    'TZOFFSETFROM:+0600',
    'TZOFFSETTO:+0500',
    'END:STANDARD',
    'END:VTIMEZONE',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n')

const ev = (...lines: string[]) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'].join('\r\n')

const read = (text: string) => readIcs([{ name: 'Home.ics', text }], '2026-01-01', '2027-12-31', 0)
const byTitle = (r: ReturnType<typeof read>, title: string) => r.events.find((e) => e.title === title)!

describe('readIcs', () => {
  const gym = local('2026-12-21T04:00:00Z') // 09:00 in Almaty

  const file = cal(
    'Home',
    ev(
      'UID:gym-1',
      'DTSTART;TZID=Asia/Almaty:20261221T090000',
      'DTEND;TZID=Asia/Almaty:20261221T100000',
      'RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,WE,FR',
      'EXDATE;TZID=Asia/Almaty:20261223T090000',
      'SUMMARY:Gym\\, legs and back',
      'X-APPLE-TRAVEL-DURATION;VALUE=DURATION:PT30M',
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'DESCRIPTION:Alarm text that must not leak',
      'END:VALARM',
    ),
    ev('UID:gym-1', 'RECURRENCE-ID;TZID=Asia/Almaty:20261225T090000', 'DTSTART;TZID=Asia/Almaty:20261225T180000', 'DTEND;TZID=Asia/Almaty:20261225T190000', 'SUMMARY:Gym\\, cardio'),
    ev('UID:gym-1', 'RECURRENCE-ID;TZID=Asia/Almaty:20261228T090000', 'DTSTART;TZID=Asia/Almaty:20261228T090000', 'SUMMARY:Gym', 'STATUS:CANCELLED'),
    ev('UID:trip', 'DTSTART;VALUE=DATE:20261229', 'DTEND;VALUE=DATE:20270103', 'SUMMARY:Almaty trip'),
    ev('UID:old', 'DTSTART;VALUE=DATE:20250310', 'DTEND;VALUE=DATE:20250311', 'SUMMARY:Old thing'),
    ev('UID:bday', 'DTSTART;VALUE=DATE:20100412', 'DTEND;VALUE=DATE:20100413', 'RRULE:FREQ=YEARLY', 'SUMMARY:Mum’s birthday'),
    ev('UID:club', 'DTSTART;TZID=Asia/Almaty:20270129T190000', 'DTEND;TZID=Asia/Almaty:20270129T210000', 'RRULE:FREQ=MONTHLY;BYDAY=-1FR', 'SUMMARY:Book club'),
    ev('UID:rent', 'DTSTART;VALUE=DATE:20270129', 'RRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', 'SUMMARY:Rent'),
    ev('UID:pills', 'DTSTART;VALUE=DATE:20270104', 'RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR;COUNT=10', 'SUMMARY:Pills'),
    ev('UID:call', 'DTSTART:20270105T060000Z', 'DURATION:PT1H30M', 'SUMMARY:Call', 'LOCATION:Zoom', 'URL:https://example.com/a', 'DESCRIPTION:Line one\\nLine two with a long tail that Apple fol', ' ds onto the next line'),
    ev('UID:odd', 'DTSTART;TZID=Asia/Almaty:20270106T080000', 'RRULE:FREQ=DAILY;BYHOUR=8,20;UNTIL=20270131T185959Z', 'SUMMARY:Odd rule'),
    ev('UID:lone', 'RECURRENCE-ID;VALUE=DATE:20270201', 'DTSTART;VALUE=DATE:20270202', 'SUMMARY:Lone change'),
  )
  const r = read(file)

  it('names the calendar and counts what it leaves out', () => {
    expect(r.calendars).toEqual(['Home'])
    expect(r.outside).toBe(1)
    expect(r.events.every((e) => e.calendar === 'Home')).toBe(true)
  })

  it('reads a weekly series with travel time, a deleted date, a moved date and a cancelled one', () => {
    const g = byTitle(r, 'Gym, legs and back')
    const shift = diffDays('2026-12-21', gym.date)
    expect(g.repeat).toEqual({ freq: 'weekly', interval: 1, days: [1, 3, 5].map((d) => (d + shift + 7) % 7) })
    expect([g.start, g.startTime]).toEqual([gym.date, gym.time])
    expect(g.travel).toBe(30)
    expect(g.notes).toBeUndefined()
    // Mon 21: kept · Wed 23: deleted · Fri 25: moved to 18:00 · Mon 28: cancelled · Wed 30: kept
    const cardio = local('2026-12-25T13:00:00Z')
    const occs = expand({ g: { id: 'g', kind: 'event', data: g as unknown as Record<string, unknown>, updatedAt: 1 } as Rec }, gym.date, addDays(gym.date, 9))
    expect(occs.map((o) => [o.start, o.title])).toEqual([
      [gym.date, 'Gym, legs and back'],
      [cardio.date, 'Gym, cardio'],
      [addDays(gym.date, 9), 'Gym, legs and back'],
    ])
    expect(occs[1].startMin).toBe(Number(cardio.time.slice(0, 2)) * 60)
  })

  it('reads whole-day events, with the end being the last day', () => {
    expect(byTitle(r, 'Almaty trip')).toMatchObject({ allDay: true, start: '2026-12-29', end: '2027-01-02' })
  })

  it('brings over endless series that started long ago', () => {
    expect(byTitle(r, 'Mum’s birthday')).toMatchObject({ start: '2010-04-12', repeat: { freq: 'yearly', interval: 1 } })
  })

  it('reads "the last Friday" and "the last weekday" of the month', () => {
    const club = local('2027-01-29T14:00:00Z') // Friday 19:00 in Almaty
    const shift = diffDays('2027-01-29', club.date)
    expect(byTitle(r, 'Book club').repeat).toEqual({ freq: 'monthly', interval: 1, pos: -1, posDay: (5 + shift + 7) % 7 })
    expect(byTitle(r, 'Rent').repeat).toEqual({ freq: 'monthly', interval: 1, pos: -1, posDay: 'weekday' })
  })

  it('reads daily-on-weekdays as weekly, with a count', () => {
    expect(byTitle(r, 'Pills').repeat).toEqual({ freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5], count: 10 })
  })

  it('reads UTC times, durations, escaped and folded text', () => {
    const c = byTitle(r, 'Call')
    const s = local('2027-01-05T06:00:00Z')
    const e = local('2027-01-05T07:30:00Z')
    expect([c.start, c.startTime, c.end, c.endTime]).toEqual([s.date, s.time, e.date, e.time])
    expect(c.notes).toBe('Line one\nLine two with a long tail that Apple folds onto the next line')
    expect(c.location).toBe('Zoom')
    expect(c.url).toBe('https://example.com/a')
  })

  it('flags rules it can only bring over roughly', () => {
    expect(r.simplified).toEqual(['Odd rule'])
    // The last date is the one whose start (08:00 in Almaty) is still before the end moment.
    const end = local('2027-01-31T18:59:59Z')
    const start = local('2027-01-06T03:00:00Z')
    expect(byTitle(r, 'Odd rule').repeat?.until).toBe(end.time < start.time ? addDays(end.date, -1) : end.date)
  })

  it('keeps a changed date whose series is missing as its own event', () => {
    expect(byTitle(r, 'Lone change')).toMatchObject({ start: '2027-02-02', icsUid: 'lone@2027-02-01' })
  })

  it('treats an unknown time zone as local time', () => {
    const odd = read(cal('Work', ev('UID:x', 'DTSTART;TZID=Not/AZone:20270110T093000', 'DTEND;TZID=Not/AZone:20270110T100000', 'SUMMARY:X')))
    expect(odd.events[0]).toMatchObject({ start: '2027-01-10', startTime: '09:30', endTime: '10:00' })
    expect(odd.calendars).toEqual(['Work'])
  })

  it('ignores files without events', () => {
    expect(read('hello').events).toEqual([])
  })
})

describe('readIcs review fixes', () => {
  const asRec = (data: object) => ({ x: { id: 'x', kind: 'event', data: data as Record<string, unknown>, updatedAt: 1 } as Rec })

  it('keeps every-2-weeks Sunday and Monday together when weeks start on Sunday', () => {
    const r = read(cal('Home', ev('UID:w', 'DTSTART;VALUE=DATE:20270103', 'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,MO;WKST=SU', 'SUMMARY:Swim')))
    const occs = expand(asRec(r.events[0]), '2027-01-01', '2027-01-31').map((o) => o.start)
    expect(occs).toEqual(['2027-01-03', '2027-01-04', '2027-01-17', '2027-01-18', '2027-01-31'])
    expect(r.simplified).toEqual([])
  })

  it('places each date of a series from a zone with daylight saving at its real time', () => {
    const r = read(
      cal('Work', ev('UID:l', 'DTSTART;TZID=Europe/London:20260105T090000', 'DTEND;TZID=Europe/London:20260105T100000', 'RRULE:FREQ=WEEKLY', 'SUMMARY:London call')),
    )
    const occs = expand(asRec(r.events[0]), '2026-01-01', '2026-12-31')
    const at = (iso: string) => {
      const w = local(iso)
      return occs.find((o) => o.start === w.date)!
    }
    const winter = local('2026-01-12T09:00:00Z') // GMT
    const summer = local('2026-07-06T08:00:00Z') // BST: 09:00 in London is 08:00 UTC
    expect(at('2026-01-12T09:00:00Z').startMin).toBe(Number(winter.time.slice(0, 2)) * 60)
    expect(at('2026-07-06T08:00:00Z').startMin).toBe(Number(summer.time.slice(0, 2)) * 60)
    expect(occs.length).toBe(52)
  })

  it('brings an event over once when the same calendar is chosen twice', () => {
    const text = cal('Home', ev('UID:a', 'DTSTART;VALUE=DATE:20270110', 'SUMMARY:A'))
    const r = readIcs([{ name: 'Home.ics', text }, { name: 'Home 2.ics', text }], '2026-01-01', '2027-12-31', 0)
    expect(r.events.map((e) => e.title)).toEqual(['A'])
  })

  it('ends a series split with "save for future events" before the split date', () => {
    // Like Apple: the old series ends at 11:00 on the 20th, the event is at 12:00 on Saturdays.
    const until = local('2026-06-20T06:00:00Z')
    const start = local('2026-06-06T07:00:00Z')
    const text = cal(
      'Sport',
      ev('UID:a', 'DTSTART:20260606T070000Z', 'DTEND:20260606T080000Z', 'RRULE:FREQ=WEEKLY;UNTIL=20260620T060000Z', 'SUMMARY:Old'),
      ev('UID:b', 'DTSTART:20260620T070000Z', 'DTEND:20260620T080000Z', 'RRULE:FREQ=WEEKLY', 'SUMMARY:New'),
    )
    const r = readIcs([{ name: 'Sport.ics', text }], '2026-01-01', '2027-12-31', 0)
    const old = r.events.find((e) => e.title === 'Old')!
    expect(old.repeat?.until).toBe(until.time < start.time ? addDays(until.date, -1) : until.date)
    const recs = Object.fromEntries(r.events.map((e, n) => [String(n), { id: String(n), kind: 'event', data: e as unknown as Record<string, unknown>, updatedAt: 1 } as Rec]))
    const onSplitDay = expand(recs, local('2026-06-20T07:00:00Z').date, local('2026-06-20T07:00:00Z').date)
    expect(onSplitDay.map((o) => o.title)).toEqual(['New'])
  })

  it('brings over "last day of the month" as one date a month', () => {
    const r = read(cal('Home', ev('UID:m', 'DTSTART;VALUE=DATE:20260131', 'RRULE:FREQ=MONTHLY;UNTIL=20260630;BYSETPOS=-1;BYMONTHDAY=28,29,30,31', 'SUMMARY:Recap')))
    const occs = expand(asRec(r.events[0]), '2026-01-01', '2026-12-31').map((o) => o.start)
    expect(occs).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31', '2026-06-30'])
    expect(r.simplified).toEqual([])
  })

  it('flags a position on month days it cannot follow', () => {
    const r = read(cal('Home', ev('UID:m', 'DTSTART;VALUE=DATE:20260101', 'RRULE:FREQ=MONTHLY;BYSETPOS=1;BYMONTHDAY=1,15', 'SUMMARY:Pay')))
    expect(r.simplified).toEqual(['Pay'])
  })

  it('keeps a place name apart from its address', () => {
    const r = read(cal('Home', ev('UID:h', 'DTSTART;VALUE=DATE:20261104', 'LOCATION:Noorsulu\\nNazarbayev Avenue\\, Almaty', 'SUMMARY:Haircut')))
    expect(r.events[0].location).toBe('Noorsulu, Nazarbayev Avenue, Almaty')
  })

  it('flags a last-day rule that lands on another date here', () => {
    // 21:00 in Almaty: the same date west of Almaty and in Almaty, the next date east of it.
    const r = read(cal('Home', ev('UID:m', 'DTSTART;TZID=Asia/Almaty:20260131T210000', 'DTEND;TZID=Asia/Almaty:20260131T220000', 'RRULE:FREQ=MONTHLY;BYSETPOS=-1;BYMONTHDAY=28,29,30,31', 'SUMMARY:Recap')))
    const movesDate = local('2026-01-31T16:00:00Z').date !== '2026-01-31'
    expect(r.simplified).toEqual(movesDate ? ['Recap'] : [])
  })
})
