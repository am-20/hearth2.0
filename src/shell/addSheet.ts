import { create } from 'zustand'

/** voice: opened by holding +, so the hint says where the microphone is. */
export const useAddSheet = create<{ open: boolean; text: string; voice: boolean }>()(() => ({ open: false, text: '', voice: false }))

let input: HTMLInputElement | null = null
export const registerAddInput = (el: HTMLInputElement | null) => {
  input = el
}

/**
 * Opens the Add sheet. The field is focused right here, inside the tap, because
 * iPhone only raises the keyboard for focus that happens during a tap.
 */
export function openAdd(text?: string, voice = false) {
  input?.focus({ preventScroll: true })
  useAddSheet.setState(text === undefined ? { open: true, voice } : { open: true, text, voice })
}

export function closeAdd() {
  input?.blur()
  useAddSheet.setState({ open: false, text: '', voice: false })
}

/** A link like /#/add?text=Call%20mom (from the Shortcut) opens the sheet with the words filled in. */
export function openFromLink(hash = window.location.hash): boolean {
  const m = /^#\/?add(?:\?(.*))?$/.exec(hash)
  if (!m) return false
  const text = new URLSearchParams(m[1] ?? '').get('text') ?? ''
  history.replaceState(null, '', window.location.pathname + window.location.search + '#/today')
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  openAdd(text)
  return true
}
