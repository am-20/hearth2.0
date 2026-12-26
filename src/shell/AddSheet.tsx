import { X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { parseLine, type Parsed } from '../add/parse'
import { shortDate } from '../cal/format'
import { describe } from '../cal/repeat'
import { listIdFor } from '../data/lists'
import { ofKind, useData } from '../data/store'
import type { CalEvent, Task, TaskList } from '../data/types'
import { keyOf, toMin } from '../lib/dates'
import { useToday } from '../lib/useToday'
import { openNew } from '../sheet/sheetState'
import { closeAdd, registerAddInput, useAddSheet } from './addSheet'
import { showToast } from './toast'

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

const KIND_LABEL = { date: 'Date', time: 'Time', rep: 'Repeats', list: 'List', flag: 'Important' }

/** "Sat 26 Dec, 15:00–16:00 · every week on Monday" */
function whenText(r: Parsed): string {
  if (!r.date) return ''
  let s = shortDate(r.date)
  if (r.time) s += r.kind === 'event' ? `, ${r.time}–${r.endTime}${r.endDate !== r.date ? ' next day' : ''}` : ` at ${r.time}`
  if (r.repeat) s += ` · ${describe(r.repeat, r.date).toLowerCase()}`
  return s
}

function whereText(r: Parsed, lists: string[]): string {
  if (r.kind === 'event') return 'Calendar'
  if (r.list) {
    const known = lists.find((l) => l.toLocaleLowerCase() === r.list!.toLocaleLowerCase())
    return known ? `${known} list` : `new list “${r.list}”`
  }
  return r.date ? 'Calendar' : 'Inbox'
}

/** Quick capture: one line, read as you type, in English or Russian. */
export function AddSheet() {
  const open = useAddSheet((s) => s.open)
  const text = useAddSheet((s) => s.text)
  const voice = useAddSheet((s) => s.voice)
  const records = useData((s) => s.records)
  const add = useData((s) => s.add)
  const remove = useData((s) => s.remove)
  const today = useToday()
  // Parts turned back into plain words, by where they start; cleared when the line changes.
  const [off, setOff] = useState<ReadonlySet<number>>(new Set())
  const field = useRef<HTMLInputElement | null>(null)
  const mirror = useRef<HTMLDivElement>(null)
  useKeyboardInset()

  const setText = (t: string) => {
    useAddSheet.setState({ text: t })
    setOff(new Set())
  }
  const close = () => {
    setOff(new Set())
    closeAdd()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOff(new Set())
      closeAdd()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const line = text.trim() ? text : ''
  const r = parseLine(line, keyOf(today), off)
  const title = r.title || line.trim()
  const lists = ofKind<TaskList>(records, 'list').map((l) => l.data.name)
  const syncScroll = () => {
    if (mirror.current && field.current) mirror.current.scrollLeft = field.current.scrollLeft
  }
  useEffect(syncScroll, [text])
  // iPhone Safari moves the caret, and scrolls a long line, without a scroll or select event on the field.
  useEffect(() => {
    if (!open) return
    let frame = 0
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (mirror.current && field.current) mirror.current.scrollLeft = field.current.scrollLeft
      })
    }
    document.addEventListener('selectionchange', later)
    return () => {
      document.removeEventListener('selectionchange', later)
      cancelAnimationFrame(frame)
    }
  }, [open])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!line.trim()) return
    const made: string[] = []
    if (r.kind === 'event' && r.date && r.time && r.endDate && r.endTime) {
      const ev: CalEvent = { title, allDay: false, start: r.date, startTime: r.time, end: r.endDate, endTime: r.endTime, createdAt: Date.now() }
      if (r.repeat) ev.repeat = r.repeat
      made.push(add<CalEvent>('event', ev))
    } else {
      let list = 'inbox'
      if (r.list) {
        const found = listIdFor(r.list)
        list = found.id
        if (found.isNew) made.push(found.id)
      }
      const task: Task = { title, done: false, list, createdAt: Date.now() }
      if (r.date) task.date = r.date
      if (r.time) task.time = r.time
      if (r.repeat) task.repeat = r.repeat
      if (r.flagged) task.flagged = true
      made.push(add<Task>('task', task))
    }
    const when = whenText(r)
    close()
    showToast(`Added “${title}”${when ? ` · ${when}` : ` to ${whereText(r, lists)}`}`, () => made.forEach((id) => remove(id)))
  }

  const details = () => {
    close()
    openNew(r.kind, {
      title,
      date: r.date,
      min: r.time ? toMin(r.time) : undefined,
      endDate: r.endDate,
      endMin: r.endTime ? toMin(r.endTime) : undefined,
      repeat: r.repeat,
      listName: r.list,
      flagged: r.flagged,
    })
  }

  // The line again, with what was understood marked behind the letters.
  const marked: { s: string; kind?: string }[] = []
  let at = 0
  for (const t of r.tokens) {
    marked.push({ s: text.slice(at, t.from) }, { s: text.slice(t.from, t.to), kind: t.kind })
    at = t.to
  }
  marked.push({ s: text.slice(at) })

  return (
    <div className={`sheet-layer${open ? ' open' : ''}`} aria-hidden={!open}>
      <div className="sheet-backdrop" onClick={close} />
      <form className="sheet" role="dialog" aria-modal="true" aria-label="Add" onSubmit={submit}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="add-row">
          <div className="add-field">
            <div className="add-mirror" ref={mirror} aria-hidden="true">
              {marked.map((m, i) => (m.kind ? <mark key={i} className={`hl hl-${m.kind}`}>{m.s}</mark> : <span key={i}>{m.s}</span>))}
            </div>
            <input
              ref={(el) => {
                registerAddInput(el)
                field.current = el
              }}
              className="add-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onScroll={syncScroll}
              onSelect={syncScroll}
              placeholder="Dentist tomorrow 15:00"
              aria-label="New item"
              enterKeyHint="done"
              autoComplete="off"
              autoCorrect="on"
              tabIndex={open ? 0 : -1}
            />
          </div>
          <button type="submit" className="btn primary" disabled={!line.trim()} tabIndex={open ? 0 : -1}>
            Add
          </button>
        </div>

        {line.trim() ? (
          <div className="add-preview" aria-live="polite">
            <div className="ap-title">
              {r.flagged && <span className="ap-flag" aria-label="Important">!</span>}
              {title}
            </div>
            <div className="ap-what">
              {r.kind === 'event' ? 'Event' : 'Task'}
              {r.date ? ` · ${whenText(r)}` : ''} · {whereText(r, lists)}
            </div>
            {r.tokens.length > 0 && (
              <div className="ap-chips">
                {r.tokens.map((t) => (
                  <button
                    key={t.from}
                    type="button"
                    className={`ap-chip hl-${t.kind}`}
                    onClick={() => setOff(new Set([...off, t.from]))}
                    aria-label={`${KIND_LABEL[t.kind]}: “${text.slice(t.from, t.to)}”. Keep as plain words`}
                    tabIndex={open ? 0 : -1}
                  >
                    {text.slice(t.from, t.to).trim()}
                    <X size={13} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="add-hint">
            {voice
              ? 'Tap 🎙 on the keyboard and say it, like “Dentist tomorrow at 3”.'
              : 'Try “Gym every mon wed fri 19:00-20:30” or “Купить молоко #продукты”. No date goes to the Inbox.'}
          </p>
        )}

        <div className="add-foot">
          <button type="button" className="link-btn" tabIndex={open ? 0 : -1} onClick={details}>
            Details
          </button>
          <button type="button" className="link-btn" onClick={close} tabIndex={open ? 0 : -1}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
