import { useRef, type MouseEvent, type PointerEvent } from 'react'

export interface Point {
  x: number
  y: number
}

const HOLD = 500
const SLOP = 10

/**
 * Long-press on a phone and right-click on a computer, both calling `onMenu`.
 * iPhone Safari has no contextmenu event for a long press, so a timer does it there.
 * The tap that ends a long press is swallowed, so it doesn't also open the item.
 */
export function useLongPress(onMenu: (at: Point | null) => void) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<Point | null>(null)
  const fired = useRef(false)

  const clear = () => {
    window.clearTimeout(timer.current)
    start.current = null
  }

  return {
    onPointerDown(e: PointerEvent) {
      if (e.pointerType === 'mouse') return
      fired.current = false
      const at = { x: e.clientX, y: e.clientY }
      start.current = at
      timer.current = window.setTimeout(() => {
        fired.current = true
        start.current = null
        navigator.vibrate?.(8)
        onMenu(null)
      }, HOLD)
    },
    onPointerMove(e: PointerEvent) {
      const s = start.current
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > SLOP) clear()
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onContextMenu(e: MouseEvent) {
      e.preventDefault()
      // A long press already opened it (Android sends contextmenu as well).
      if (fired.current || start.current) {
        clear()
        if (!fired.current) {
          fired.current = true
          onMenu(null)
        }
        return
      }
      // Right-click opens it at the pointer; the keyboard's menu key gives no position.
      onMenu(e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : null)
    },
    onClickCapture(e: MouseEvent) {
      if (!fired.current) return
      fired.current = false
      e.preventDefault()
      e.stopPropagation()
    },
  }
}
