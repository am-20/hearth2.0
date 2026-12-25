import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useData } from '../data/store'
import type { Task } from '../data/types'
import { openNew } from '../sheet/sheetState'
import { closeAdd, registerAddInput, useAddSheet } from './addSheet'

/** Keeps the sheet above the iPhone keyboard, which covers fixed elements otherwise. */
function useKeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      document.documentElement.style.setProperty('--kb', `${Math.round(inset)}px`)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
}

/** Quick capture: type a line, it lands in the Inbox. Smart dates come with the calendar. */
export function AddSheet() {
  const open = useAddSheet((s) => s.open)
  const add = useData((s) => s.add)
  const [text, setText] = useState('')
  const [added, setAdded] = useState(0)
  const timer = useRef<number | undefined>(undefined)
  useKeyboardInset()

  const close = () => {
    setText('')
    setAdded(0)
    closeAdd()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setText('')
      setAdded(0)
      closeAdd()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const title = text.trim()
    if (!title) return
    add<Task>('task', { title, done: false, list: 'inbox', createdAt: Date.now() })
    setText('')
    setAdded((n) => n + 1)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAdded(0), 2500)
  }

  return (
    <div className={`sheet-layer${open ? ' open' : ''}`} aria-hidden={!open}>
      <div className="sheet-backdrop" onClick={close} />
      <form className="sheet" role="dialog" aria-modal="true" aria-label="Add to Inbox" onSubmit={submit}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="add-row">
          <input
            ref={registerAddInput}
            className="add-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add to Inbox"
            aria-label="New item"
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="on"
            tabIndex={open ? 0 : -1}
          />
          <button type="submit" className="btn primary" disabled={!text.trim()} tabIndex={open ? 0 : -1}>
            Add
          </button>
        </div>
        <div className="add-foot">
          <span className="add-note" aria-live="polite">
            {added ? (added === 1 ? 'Added to Inbox' : `${added} added to Inbox`) : 'Lands in your Inbox. Sort it later.'}
          </span>
          <span className="add-actions">
            <button
              type="button"
              className="link-btn"
              tabIndex={open ? 0 : -1}
              onClick={() => {
                const title = text.trim()
                close()
                openNew('task', { title })
              }}
            >
              Details
            </button>
            <button type="button" className="link-btn" onClick={close} tabIndex={open ? 0 : -1}>
              Done
            </button>
          </span>
        </div>
      </form>
    </div>
  )
}
