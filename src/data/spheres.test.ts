import { describe, expect, it } from 'vitest'
import { autoSphere, sphereOf } from './spheres'

describe('autoSphere', () => {
  it('follows the Apple calendar an event came from', () => {
    expect(autoSphere('Anything', 'Sport')).toBe('health')
    expect(autoSphere('Anything', 'Finance')).toBe('money')
    expect(autoSphere('Anything', 'Work')).toBe('work')
    expect(autoSphere('Anything', 'Socializing')).toBe('social')
    expect(autoSphere('Anything', 'Cleaning')).toBe('home')
    expect(autoSphere('Anything', '🏠 Home')).toBe('home')
  })

  it('lets the title decide for a Personal calendar, else Live for myself', () => {
    expect(autoSphere('Dentist', 'Personal')).toBe('health')
    expect(autoSphere('IELTS Speaking', 'Personal')).toBe('growth')
    expect(autoSphere('Organize budget', 'Personal')).toBe('money')
    expect(autoSphere('Event w/Mom', 'Personal')).toBe('family')
    expect(autoSphere('Wake up', 'Personal')).toBe('self')
  })

  it('reads English and Russian words', () => {
    expect(autoSphere('Gym')).toBe('health')
    expect(autoSphere('Тренировка в зале')).toBe('health')
    expect(autoSphere('Lashes')).toBe('self')
    expect(autoSphere('Маникюр')).toBe('self')
    expect(autoSphere('Pay rent')).toBe('money')
    expect(autoSphere('Оплатить интернет')).toBe('money')
    expect(autoSphere('Flight to Rome')).toBe('travel')
    expect(autoSphere('Отпуск')).toBe('travel')
    expect(autoSphere('Позвонить маме')).toBe('family')
    expect(autoSphere('Свидание')).toBe('love')
    expect(autoSphere('Anna birthday')).toBe('social')
    expect(autoSphere('День рождения Ани')).toBe('social')
    expect(autoSphere('Английский урок')).toBe('growth')
    expect(autoSphere('Read 20 pages')).toBe('growth')
    expect(autoSphere('Laundry')).toBe('home')
    expect(autoSphere('Уборка')).toBe('home')
    expect(autoSphere('Zoom meeting')).toBe('work')
    expect(autoSphere('Созвон с командой')).toBe('work')
  })

  it('reads emoji', () => {
    expect(autoSphere('💅 Something')).toBe('self')
    expect(autoSphere('🏋️ Leg day')).toBe('health')
    expect(autoSphere('✈️ Almaty')).toBe('travel')
  })

  it('matches whole words, not parts of them', () => {
    expect(autoSphere('Update the docs')).toBe(null)
    expect(autoSphere('Brunch')).toBe(null)
    expect(autoSphere('Папка с документами')).toBe(null)
    expect(autoSphere('Something')).toBe(null)
  })

  it('puts the more particular sphere first', () => {
    expect(autoSphere('Mom birthday')).toBe('family')
    expect(autoSphere('Call the bank')).toBe('money')
  })
})

describe('sphereOf', () => {
  it('prefers a sphere picked by hand, and none means none', () => {
    expect(sphereOf({ title: 'Gym', sphere: 'love' })).toBe('love')
    expect(sphereOf({ title: 'Gym', sphere: 'none' })).toBe(null)
    expect(sphereOf({ title: 'Gym' })).toBe('health')
  })

  it('ignores a stored value it does not know', () => {
    expect(sphereOf({ title: 'Gym', sphere: 'nonsense' as never })).toBe('health')
  })
})
