import { create } from 'zustand'
import type { Point } from '../lib/useLongPress'

interface MenuState {
  id: string | null
  /** Where a right-click was, for a small menu there; null shows it as a sheet from the bottom. */
  at: Point | null
  openedAt: number
  screen: 'main' | 'lists'
}

export const useTaskMenu = create<MenuState>()(() => ({ id: null, at: null, openedAt: 0, screen: 'main' }))

export const openTaskMenu = (id: string, at: Point | null) => useTaskMenu.setState({ id, at, openedAt: Date.now(), screen: 'main' })
export const closeTaskMenu = () => useTaskMenu.setState({ id: null, at: null })
export const showListsScreen = (screen: 'main' | 'lists') => useTaskMenu.setState({ screen })
