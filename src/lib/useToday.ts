import { useEffect, useState } from 'react'

/** Today's date, which moves on at midnight and when the app comes back to the front. */
export function useToday() {
  const [today, setToday] = useState(() => new Date())
  useEffect(() => {
    const check = () =>
      setToday((prev) => {
        const now = new Date()
        return now.toDateString() === prev.toDateString() ? prev : now
      })
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}

/** Minutes since midnight, updated every minute and when the app comes back to the front. */
export function useMinute() {
  const [min, setMin] = useState(() => nowOf(new Date()))
  useEffect(() => {
    const tick = () => setMin(nowOf(new Date()))
    const timer = window.setInterval(tick, 15_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return min
}

const nowOf = (d: Date) => d.getHours() * 60 + d.getMinutes()
