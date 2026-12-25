import { Check, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ofKind, useData } from '../data/store'
import type { Rec, Task } from '../data/types'
import { toggleTask } from '../cal/actions'
import { openEdit } from '../sheet/sheetState'
import { openAdd } from '../shell/addSheet'
import { ViewHead } from '../shell/Shell'

/** How long a ticked item stays in place before it moves to Completed. */
const SETTLE = 1200

export function Inbox() {
  const records = useData((s) => s.records)
  const remove = useData((s) => s.remove)
  const [settling, setSettling] = useState<string[]>([])
  const [showDone, setShowDone] = useState(false)
  const timers = useRef(new Map<string, number>())

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => window.clearTimeout(t))
  }, [])

  const tasks = ofKind<Task>(records, 'task').filter((t) => !t.data.date)
  const open = tasks
    .filter((t) => !t.data.done || settling.includes(t.id))
    .sort((a, b) => b.data.createdAt - a.data.createdAt)
  const done = tasks
    .filter((t) => t.data.done && !settling.includes(t.id))
    .sort((a, b) => (b.data.doneAt ?? 0) - (a.data.doneAt ?? 0))

  const toggle = (t: Rec<Task>) => {
    const nowDone = !t.data.done
    toggleTask(t.id)
    window.clearTimeout(timers.current.get(t.id))
    if (!nowDone) {
      setSettling((s) => s.filter((id) => id !== t.id))
      return
    }
    setSettling((s) => [...s, t.id])
    timers.current.set(
      t.id,
      window.setTimeout(() => setSettling((s) => s.filter((id) => id !== t.id)), SETTLE),
    )
  }

  return (
    <>
      <ViewHead title="Inbox" />
      {open.length === 0 ? (
        <section className="empty">
          <h2>All clear</h2>
          <p>Anything you add lands here until you give it a date.</p>
          <button type="button" className="btn" onClick={openAdd}>
            <Plus size={18} aria-hidden="true" /> Add something
          </button>
        </section>
      ) : (
        <ul className="list">
          {open.map((t) => (
            <Row key={t.id} task={t} onToggle={() => toggle(t)} />
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <section className="done-block">
          <button type="button" className="link-btn" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
            {showDone ? 'Hide completed' : `Show completed (${done.length})`}
          </button>
          {showDone && (
            <ul className="list">
              {done.map((t) => (
                <Row key={t.id} task={t} onToggle={() => toggle(t)} onDelete={() => remove(t.id)} />
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  )
}

function Row({ task, onToggle, onDelete }: { task: Rec<Task>; onToggle: () => void; onDelete?: () => void }) {
  const { title, done } = task.data
  return (
    <li className={`row${done ? ' done' : ''}`}>
      <button
        type="button"
        className="tick"
        onClick={onToggle}
        aria-label={done ? `Mark “${title}” as not done` : `Complete “${title}”`}
        aria-pressed={done}
      >
        <Check size={14} strokeWidth={3} aria-hidden="true" />
      </button>
      <button type="button" className="row-title" onClick={() => openEdit(task.id)}>
        {title}
      </button>
      {onDelete && (
        <button type="button" className="icon-btn" onClick={onDelete} aria-label={`Delete “${title}”`}>
          <Trash2 size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
      )}
    </li>
  )
}
