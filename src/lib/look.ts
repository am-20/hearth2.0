import { create } from 'zustand'

/** Paper by day, Night after dark. "auto" follows the clock. */
export type LookChoice = 'auto' | 'paper' | 'night'
export type Look = 'paper' | 'night'

const KEY = 'hearth-look'
const COLORS: Record<Look, string> = { paper: '#f6f1e7', night: '#15110e' }

/** Paper from 07:00 until 19:00, Night otherwise. Keep in step with the script in index.html. */
export function lookFor(choice: LookChoice, now = new Date()): Look {
  if (choice !== 'auto') return choice
  const h = now.getHours()
  return h >= 7 && h < 19 ? 'paper' : 'night'
}

function readChoice(): LookChoice {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'paper' || v === 'night' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

function paint(look: Look) {
  const root = document.documentElement
  if (root.dataset.look !== look) root.dataset.look = look
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[look])
}

interface LookState {
  choice: LookChoice
  look: Look
  choose: (choice: LookChoice) => void
  refresh: () => void
}

export const useLook = create<LookState>()((set, get) => ({
  choice: readChoice(),
  look: lookFor(readChoice()),
  choose(choice) {
    try {
      localStorage.setItem(KEY, choice)
    } catch {
      // Not saved: still applies until the app closes.
    }
    const look = lookFor(choice)
    paint(look)
    set({ choice, look })
  },
  refresh() {
    const look = lookFor(get().choice)
    paint(look)
    if (look !== get().look) set({ look })
  },
}))

/** Applies the look now and keeps "auto" in step with the clock. */
export function startLook() {
  const { refresh } = useLook.getState()
  refresh()
  window.setInterval(refresh, 60_000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh()
  })
}
