import { describe as group, expect, it } from 'vitest'
import { parseLine } from './parse'

// Friday 25 December 2026
const T = '2026-12-25'
const p = (s: string, off?: Set<number>) => parseLine(s, T, off)

group('your examples', () => {
  it('Dentist tomorrow 15:00: an hour-long event', () => {
    expect(p('Dentist tomorrow 15:00')).toMatchObject({ title: 'Dentist', kind: 'event', date: '2026-12-26', time: '15:00', endDate: '2026-12-26', endTime: '16:00' })
  })
  it('Позвонить маме в воскресенье утром: a task at 9', () => {
    const r = p('Позвонить маме в воскресенье утром')
    expect(r).toMatchObject({ title: 'Позвонить маме', kind: 'task', date: '2026-12-27', time: '09:00' })
    expect(r.endTime).toBeUndefined()
  })
  it('Gym every mon wed fri 19:00-20:30: a repeating event from today', () => {
    expect(p('Gym every mon wed fri 19:00-20:30')).toMatchObject({
      title: 'Gym', kind: 'event', date: '2026-12-25', time: '19:00', endTime: '20:30', repeat: { freq: 'weekly', interval: 1, days: [1, 3, 5] },
    })
  })
  it('a #list, no date', () => {
    const r = p('Купить молоко и яйца #продукты')
    expect(r).toMatchObject({ title: 'Купить молоко и яйца', kind: 'task', list: 'продукты' })
    expect(r.date).toBeUndefined()
  })
  it('Pay rent on the 5th every month: a monthly task', () => {
    expect(p('Pay rent on the 5th every month')).toMatchObject({ title: 'Pay rent', kind: 'task', date: '2027-01-05', repeat: { freq: 'monthly', interval: 1 } })
  })
  it('plain words stay plain', () => {
    expect(p('Idea: a cosy reading corner')).toEqual({ title: 'Idea: a cosy reading corner', kind: 'task', tokens: [] })
  })
})

group('dates', () => {
  it.each([
    ['report today', '2026-12-25'],
    ['report tmrw', '2026-12-26'],
    ['report day after tomorrow', '2026-12-27'],
    ['отчёт послезавтра', '2026-12-27'],
    ['report on mon', '2026-12-28'],
    ['report monday', '2026-12-28'],
    ['report fri', '2027-01-01'],
    ['report next tue', '2026-12-29'],
    ['отчёт в пятницу', '2027-01-01'],
    ['отчёт в следующую среду', '2026-12-30'],
    ['report next week', '2026-12-28'],
    ['отчёт на следующей неделе', '2026-12-28'],
    ['hike this weekend', '2026-12-26'],
    ['поход в выходные', '2026-12-26'],
    ['report 26 dec', '2026-12-26'],
    ['report dec 31st', '2026-12-31'],
    ['отчёт 26 декабря', '2026-12-26'],
    ['отчёт 5 января', '2027-01-05'],
    ['report 26.12', '2026-12-26'],
    ['report 20.12', '2027-12-20'],
    ['report 10/01/2027', '2027-01-10'],
    ['report on the 5th', '2027-01-05'],
    ['отчёт 5-го', '2027-01-05'],
    ['dentist in 3 days', '2026-12-28'],
    ['dentist in two weeks', '2027-01-08'],
    ['отчёт через неделю', '2027-01-01'],
    ['отчёт через 3 дня', '2026-12-28'],
    ['отчёт через месяц', '2027-01-25'],
  ])('%s', (line, date) => {
    const r = p(line)
    expect(r.date).toBe(date)
    expect(r.kind).toBe('task')
    expect(['report', 'отчёт', 'hike', 'поход', 'dentist']).toContain(r.title)
  })
})

group('times', () => {
  it.each([
    ['call 3pm', '15:00', '16:00'],
    ['call at 3', '15:00', '16:00'],
    ['call at 10', '10:00', '11:00'],
    ['звонок в 15', '15:00', '16:00'],
    ['звонок в 3 часа', '15:00', '16:00'],
    ['call 9:30am', '09:30', '10:30'],
    ['lunch at noon', '12:00', '13:00'],
    ['обед в полдень', '12:00', '13:00'],
    ['lunch 12-13', '12:00', '13:00'],
    ['lunch 12:30–13:15', '12:30', '13:15'],
    ['стрижка с 15 до 17', '15:00', '17:00'],
    ['call 3-4pm', '15:00', '16:00'],
    ['call 15:00 for 30 min', '15:00', '15:30'],
    ['встреча в 10 на 2 часа', '10:00', '12:00'],
    ['meeting 10:00 for 1.5h', '10:00', '11:30'],
  ])('%s', (line, time, endTime) => {
    expect(p(line)).toMatchObject({ kind: 'event', date: T, time, endTime })
  })

  it('a time past midnight ends the next day', () => {
    expect(p('flight 23:00 for 3h')).toMatchObject({ kind: 'event', time: '23:00', endTime: '02:00', endDate: '2026-12-26' })
  })

  it.each([
    ['call mom this morning', '09:00'],
    ['call mom tomorrow evening', '19:00'],
    ['party tonight', '19:00'],
    ['созвон днём', '14:00'],
    ['прогулка вечером', '19:00'],
    ['звонок сегодня вечером', '19:00'],
    ['read at night', '21:00'],
  ])('%s: a task with a time', (line, time) => {
    expect(p(line)).toMatchObject({ kind: 'task', time })
  })
})

group('repeats', () => {
  it.each([
    ['vitamins every day', { freq: 'daily', interval: 1 }],
    ['витамины каждый день', { freq: 'daily', interval: 1 }],
    ['cleaning every 2 weeks', { freq: 'weekly', interval: 2 }],
    ['уборка раз в две недели', { freq: 'weekly', interval: 2 }],
    ['уборка каждые 3 дня', { freq: 'daily', interval: 3 }],
    ['standup weekdays', { freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] }],
    ['стендап по будням', { freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] }],
    ['йога по понедельникам и средам', { freq: 'weekly', interval: 1, days: [1, 3] }],
    ['йога каждый понедельник', { freq: 'weekly', interval: 1, days: [1] }],
    ['review monthly', { freq: 'monthly', interval: 1 }],
    ['отчёт ежемесячно', { freq: 'monthly', interval: 1 }],
    ['birthday every year', { freq: 'yearly', interval: 1 }],
    ['оплата каждый месяц 5-го', { freq: 'monthly', interval: 1 }],
  ])('%s', (line, repeat) => {
    expect(p(line).repeat).toEqual(repeat)
  })

  it('weekly days start on the first of them', () => {
    expect(p('йога каждый понедельник').date).toBe('2026-12-28')
    expect(p('standup weekdays').date).toBe('2026-12-25')
  })

  it('a typed date wins over the repeat’s first date', () => {
    expect(p('оплата каждый месяц 5-го').date).toBe('2027-01-05')
    expect(p('vitamins every day from 1 jan').date).toBe('2027-01-01')
  })

  it('a repeat with a time is an event', () => {
    expect(p('йога по понедельникам и средам 8:00')).toMatchObject({ kind: 'event', time: '08:00', endTime: '09:00' })
  })
})

group('lists, flags and plain words', () => {
  it('reads #list and !', () => {
    expect(p('Pay bills ! #home')).toMatchObject({ title: 'Pay bills', flagged: true, list: 'home' })
  })
  it('keeps counts and names as words', () => {
    for (const s of ['2-3 eggs', 'Morning Routine', 'Sun lamp', 'Wed planner', 'Sunshine call', 'Vacation trip FEB27', 'Lunch w/cheilers', 'Calisthenics']) {
      expect(p(s)).toMatchObject({ title: s, tokens: [] })
    }
  })
  it('marks where each understood part is', () => {
    expect(p('Dentist tomorrow 15:00').tokens).toEqual([
      { from: 8, to: 16, kind: 'date' },
      { from: 17, to: 22, kind: 'time' },
    ])
  })
  it('turns a part back into words when you ask', () => {
    expect(p('Dentist tomorrow 15:00', new Set([8]))).toMatchObject({ title: 'Dentist tomorrow', date: T, time: '15:00' })
  })
  it('keeps decimals as numbers', () => {
    expect(p('Buy 1.5 kg apples')).toMatchObject({ title: 'Buy 1.5 kg apples', tokens: [] })
    expect(p('Run 10.5 km')).toMatchObject({ title: 'Run 10.5 km', tokens: [] })
    expect(p('report 5.01').date).toBe('2027-01-05')
    expect(p('report 3.1.2027').date).toBe('2027-01-03')
  })
  it('keeps counts after a bare range or в N as words', () => {
    expect(p('Read 10-12 pages')).toMatchObject({ title: 'Read 10-12 pages', kind: 'task', tokens: [] })
    expect(p('Увеличить в 2 раза')).toMatchObject({ title: 'Увеличить в 2 раза', kind: 'task', tokens: [] })
    expect(p('lunch 12-13 tomorrow')).toMatchObject({ title: 'lunch', kind: 'event', date: '2026-12-26', time: '12:00', endTime: '13:00' })
    expect(p('встреча в 10 завтра')).toMatchObject({ title: 'встреча', kind: 'event', date: '2026-12-26', time: '10:00' })
  })
  it('reads в 10 утра, в 7 вечера, в 2 ночи', () => {
    expect(p('подъём в 6 утра').time).toBe('06:00')
    expect(p('ужин в 7 вечера').time).toBe('19:00')
    expect(p('звонок в 3 дня').time).toBe('15:00')
    expect(p('фильм в 11 ночи').time).toBe('23:00')
    expect(p('рейс в 2 ночи').time).toBe('02:00')
  })
  it('keeps words that only start like среда', () => {
    expect(p('Читать в среднем 20 страниц')).toMatchObject({ title: 'Читать в среднем 20 страниц', tokens: [] })
    expect(p('Оценки по среднему баллу')).toMatchObject({ title: 'Оценки по среднему баллу', tokens: [] })
    expect(p('йога по средам').repeat).toEqual({ freq: 'weekly', interval: 1, days: [3] })
    expect(p('отчёт в среду').date).toBe('2026-12-30')
  })
  it('ends an overnight range after midnight', () => {
    expect(p('Night shift 23:00-01:30')).toMatchObject({ kind: 'event', time: '23:00', endTime: '01:30', endDate: '2026-12-26' })
  })
  it('keeps a second date as words', () => {
    expect(p('move from tomorrow to 30 dec')).toMatchObject({ date: '2026-12-26' })
  })
})
