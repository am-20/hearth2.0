import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

export interface Point {
  x: number
  y: number
}

const HOLD = 500
const PRESSING = 150
const SLOP = 10

const noSelect = (e: Event) => e.preventDefault()

/**
 * After a long press the lifting finger may still send a click, landing on whatever is under it now:
 * often an item of the menu that just opened. That one click is dropped, wherever it lands.
 * A new touch with no click before it (iPhone may send none) ends the wait.
 */
function dropNextClick() {
  const drop = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    done()
  }
  const done = () => {
    window.removeEventListener('click', drop, true)
    window.removeEventListener('pointerdown', done, true)
  }
  window.addEventListener('click', drop, true)
  // Added after this press's own pointer events, so only a later touch ends the wait.
  window.setTimeout(() => window.addEventListener('pointerdown', done, true), 0)
}

/**
 * Long-press on a phone and right-click on a computer, both calling `onMenu` with the pressed element.
 * iPhone Safari has no contextmenu event for a long press, so a timer does it there.
 * The click that ends a long press is dropped, so it neither opens the item nor picks from the menu.
 */
export function useLongPress(onMenu: (at: Point | null, el: HTMLElement) => void) {
  const timer = useRef<number | undefined>(undefined)
  const soon = useRef<number | undefined>(undefined)
  const start = useRef<Point | null>(null)
  const fired = useRef(false)
  const [pressing, setPressing] = useState(false)

  const clear = () => {
    window.clearTimeout(timer.current)
    window.clearTimeout(soon.current)
    start.current = null
    setPressing(false)
    document.removeEventListener('selectstart', noSelect)
  }
  // A row that goes away mid-press (synced from another device, a tab switch) leaves nothing behind.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      window.clearTimeout(soon.current)
      document.removeEventListener('selectstart', noSelect)
    },
    [],
  )
  const fire = (el: HTMLElement, at: Point | null, touch: boolean) => {
    clear()
    if (touch) dropNextClick()
    // iPhone may have begun a selection under the finger: drop it.
    window.getSelection()?.removeAllRanges()
    navigator.vibrate?.(8)
    onMenu(at, el)
  }

  return {
    pressing,
    handlers: {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (e.pointerType === 'mouse') return
        fired.current = false
        start.current = { x: e.clientX, y: e.clientY }
        const el = e.currentTarget
        // While a finger is down, iPhone may not start selecting text.
        document.addEventListener('selectstart', noSelect)
        soon.current = window.setTimeout(() => setPressing(true), PRESSING)
        timer.current = window.setTimeout(() => {
          fired.current = true
          fire(el, null, true)
        }, HOLD)
      },
      onPointerMove(e: PointerEvent) {
        const s = start.current
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > SLOP) clear()
      },
      onPointerUp: clear,
      onPointerCancel: clear,
      onContextMenu(e: MouseEvent<HTMLElement>) {
        e.preventDefault()
        if (fired.current) return
        // Android sends contextmenu for a long press; a right-click opens at the pointer;
        // the keyboard's menu key gives no position.
        const touch = start.current !== null
        if (touch) fired.current = true
        fire(e.currentTarget, !touch && (e.clientX || e.clientY) ? { x: e.clientX, y: e.clientY } : null, touch)
      },
    },
  }
}
