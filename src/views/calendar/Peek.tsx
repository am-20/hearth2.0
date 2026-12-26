import { Check, MapPin, Repeat as RepeatIcon, X } from 'lucide-react'
import { useState } from 'react'
import { deleteItem, toggleTask } from '../../cal/actions'
import { when } from '../../cal/format'
import type { Occ } from '../../cal/model'
import { describe } from '../../cal/repeat'
import { useData } from '../../data/store'
import type { CalEvent, Task } from '../../data/types'
import { openEdit } from '../../sheet/sheetState'
import { sphereName } from '../../data/spheres'
import { ScopeChoice } from '../../sheet/ScopeChoice'

/** Tap a block: the full title and details show, and the week stays in view. */
export function Peek({ occ, onClose }: { occ: Occ; onClose: () => void }) {
  const rec = useData((s) => s.records[occ.recId])
  const [asking, setAsking] = useState(false)
  if (!rec || rec.deleted) return null
  const data = rec.data as unknown as CalEvent | Task
  const repeat = data.repeat ? describe(data.repeat, 'start' in data ? data.start : (data.date ?? occ.start)) : null
  const isEvent = occ.kind === 'event'

  const remove = () => {
    if (isEvent && occ.repeating) setAsking(true)
    else {
      deleteItem(occ.recId)
      onClose()
    }
  }

  return (
    <>
      <div className="peek" role="dialog" aria-label={occ.title}>
        <div className="peek-top">
          {!isEvent && (
            <button
              type="button"
              className="tick"
              aria-pressed={Boolean(occ.done)}
              aria-label={occ.done ? 'Mark as not done' : 'Complete'}
              onClick={() => {
                toggleTask(occ.recId)
                onClose()
              }}
            >
              <Check size={14} strokeWidth={3} aria-hidden="true" />
            </button>
          )}
          <div className="peek-main">
            <h2 className={occ.done ? 'is-done' : ''}>{occ.title}</h2>
            <p className={occ.overdue ? 'overdue' : ''}>{occ.overdue ? `Overdue · was due ${when({ ...occ, start: occ.occDate, end: occ.occDate })}` : when(occ)}</p>
            {occ.sphere && (
              <p>
                <i className="sphere-dot" data-sphere={occ.sphere} aria-hidden="true" /> {sphereName(occ.sphere)}
              </p>
            )}
            {repeat && (
              <p>
                <RepeatIcon size={13} aria-hidden="true" /> {repeat}
              </p>
            )}
            {occ.location && (
              <p>
                <MapPin size={13} aria-hidden="true" /> {occ.location}
              </p>
            )}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="peek-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              openEdit(occ.recId, isEvent ? occ.occDate : undefined)
              onClose()
            }}
          >
            Edit
          </button>
          <button type="button" className="btn danger-text" onClick={remove}>
            Delete
          </button>
        </div>
      </div>
      {asking && (
        <ScopeChoice
          verb="Delete"
          onCancel={() => setAsking(false)}
          onPick={(scope) => {
            deleteItem(occ.recId, occ.occDate, scope)
            setAsking(false)
            onClose()
          }}
        />
      )}
    </>
  )
}
