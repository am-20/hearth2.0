import { create } from 'zustand'
import type { Point } from '../lib/useLongPress'

interface MenuState {
  id: string | null
  /** Where a right-click was, for a small menu there; null shows it as a sheet from the bottom. */
  at: Point | null
  /** Where the pressed task sits, to lift a copy of it above the dimmed page. */
  rect: { top: number; left: number; width: number; height: number } | null
  screen: 'main' | 'lists'
}

export const useTaskMenu = create<MenuState>()(() => ({ id: null, at: null, rect: null, screen: 'main' }))

export function openTaskMenu(id: string, at: Point | null, el?: HTMLElement) {
  const r = el?.getBoundingClientRect()
  const rect = r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null
  useTaskMenu.setState({ id, at, rect, screen: 'main' })
}
export const closeTaskMenu = () => useTaskMenu.setState({ id: null, at: null, rect: null })
export const showListsScreen = (screen: 'main' | 'lists') => useTaskMenu.setState({ screen })
