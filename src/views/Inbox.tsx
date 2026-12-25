import { Check, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { listOf, listsOf } from '../data/lists'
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
  const [tab, setTab] = useState('inbox')
  const timers = useRef(new Map<string, number>())

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => window.clearTimeout(t))
  }, [])

  const lists = listsOf(records)
  // A list deleted on another device falls back to the Inbox tab.
  const here = lists.some((l) => l.id === tab) ? tab : 'inbox'
  const undated = ofKind<Task>(records, 'task').filter((t) => !t.data.date)
  const tasks = undated.filter((t) => listOf(records, t.data) === here)
  const left = (id: string) => undated.filter((t) => !t.data.done && listOf(records, t.data) === id).length
  const listName = lists.find((l) => l.id === here)?.data.name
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
      {lists.length > 0 && (
        <div className="list-tabs" role="tablist" aria-label="Lists">
          {[{ id: 'inbox', name: 'Inbox' }, ...lists.map((l) => ({ id: l.id, name: l.data.name }))].map((l) => (
            <button
              key={l.id}
              type="button"
              role="tab"
              aria-selected={here === l.id}
              className={`list-tab${here === l.id ? ' on' : ''}`}
              onClick={() => {
                setTab(l.id)
                setShowDone(false)
              }}
            >
              {l.name}
              {left(l.id) > 0 && <span className="list-tab-n">{left(l.id)}</span>}
            </button>
          ))}
        </div>
      )}
      {open.length === 0 ? (
        <section className="empty">
          <h2>{listName ? `Nothing in ${listName}` : 'All clear'}</h2>
          <p>{listName ? `Add “#${listName}” to a line to put it here.` : 'Anything you add lands here until you give it a date.'}</p>
          <button type="button" className="btn" onClick={() => openAdd()}>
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
