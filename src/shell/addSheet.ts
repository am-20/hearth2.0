import { create } from 'zustand'

export const useAddSheet = create<{ open: boolean; text: string }>()(() => ({ open: false, text: '' }))

let input: HTMLInputElement | null = null
export const registerAddInput = (el: HTMLInputElement | null) => {
  input = el
}

/**
 * Opens the Add sheet. The field is focused right here, inside the tap, because
 * iPhone only raises the keyboard for focus that happens during a tap.
 */
export function openAdd() {
  input?.focus({ preventScroll: true })
  useAddSheet.setState({ open: true })
}

export function closeAdd() {
  input?.blur()
  useAddSheet.setState({ open: false, text: '' })
}
