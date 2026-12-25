import { create } from 'zustand'

interface Toast {
  text: string
  undo?: () => void
  n: number
}

let n = 0
export const useToast = create<{ toast: Toast | null }>()(() => ({ toast: null }))

/** A short note at the bottom, with Undo when there's something to take back. */
export function showToast(text: string, undo?: () => void) {
  useToast.setState({ toast: { text, undo, n: ++n } })
}
export const hideToast = () => useToast.setState({ toast: null })
