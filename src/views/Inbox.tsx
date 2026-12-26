import { Check, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { listOf, listsOf } from '../data/lists'
import { ofKind, useData } from '../data/store'
import type { Rec, Task } from '../data/types'
import { toggleTask } from '../cal/actions'
import { openEdit } from '../sheet/sheetState'
import { useLongPress } from '../lib/useLongPress'
import { useMinute } from '../lib/useToday'
import { openAdd } from '../shell/addSheet'
import { openTaskMenu, useTaskMenu } from '../shell/taskMenu'
import { splitInbox } from './inboxRows'
import { ViewHead } from '../shell/Shell'

export function Inbox() {
  const records = useData((s) => s.records)
  const remove = useData((s) => s.remove)
  const [showDone, setShowDone] = useState(false)
  const [tab, setTab] = useState('inbox')
  // Re-reads the clock every minute, so a day-old ticked task leaves without a reload.
  useMinute()

  const lists = listsOf(records)
  // A list deleted on another device falls back to the Inbox tab.
  const here = lists.some((l) => l.id === tab) ? tab : 'inbox'
  const undated = ofKind<Task>(records, 'task').filter((t) => !t.data.date)
  const left = (id: string) => undated.filter((t) => !t.data.done && listOf(records, t.data) === id).length
  const listName = lists.find((l) => l.id === here)?.data.name
  const { shown: open, older: done } = splitInbox(undated.filter((t) => listOf(records, t.data) === here))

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
          <button type="button" className="btn" onClick={openAdd}>
            <Plus size={18} aria-hidden="true" /> Add something
          </button>
        </section>
      ) : (
        <ul className="list">
          {open.map((t) => (
            <Row key={t.id} task={t} onToggle={() => toggleTask(t.id)} />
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
                <Row key={t.id} task={t} onToggle={() => toggleTask(t.id)} onDelete={() => remove(t.id)} />
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  )
}

function Row({ task, onToggle, onDelete }: { task: Rec<Task>; onToggle: () => void; onDelete?: () => void }) {
  const { title, done, flagged } = task.data
  const { pressing, handlers } = useLongPress((at, el) => openTaskMenu(task.id, at, el))
  const lifted = useTaskMenu((s) => s.id === task.id)
  return (
    <li className={`row${done ? ' done' : ''}${pressing ? ' pressing' : ''}${lifted ? ' lifted' : ''}`} {...handlers}>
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
        {flagged && <span className="row-flag" aria-label="Important">! </span>}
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
