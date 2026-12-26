import { Check, ChevronLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { changeOne, splitFuture } from '../cal/edit'
import { deleteItem } from '../cal/actions'
import { eventOn } from '../cal/model'
import { describe, endRepeatLabel, followStart, type Repeat } from '../cal/repeat'
import { listIdFor } from '../data/lists'
import { autoSphere, SPHERES, sphereName, type SphereChoice, type SphereId } from '../data/spheres'
import { useData } from '../data/store'
import type { CalEvent, EventFields, Task } from '../data/types'
import { addDays, diffDays, fromMin, nowMin, todayKey, toMin } from '../lib/dates'
import { EndRepeat, RepeatCustom, RepeatList } from './RepeatScreens'
import { ScopeChoice } from './ScopeChoice'
import { closeSheet, useSheet, type SheetTarget } from './sheetState'

type Screen = 'main' | 'repeat' | 'custom' | 'end' | 'sphere'

interface Draft {
  kind: 'event' | 'task'
  title: string
  location: string
  notes: string
  url: string
  allDay: boolean
  start: string
  startTime: string
  end: string
  endTime: string
  travel: number
  repeat?: Repeat
  hasDate: boolean
  date: string
  hasTime: boolean
  time: string
  /** New tasks from the Add line: the list typed after # and the ! mark. */
  listName?: string
  flagged?: boolean
  /** Picked by hand; undefined is automatic. */
  sphere?: SphereChoice
  /** The Apple calendar an imported event came from, which the automatic sphere follows. */
  calendar?: string
}

const TRAVEL = [0, 5, 15, 30, 60, 90, 120]
const travelLabel = (m: number) => (m === 0 ? 'None' : m < 60 ? `${m} minutes` : m === 60 ? '1 hour' : `${m / 60} hours`)

function blank(kind: 'event' | 'task'): Draft {
  const today = todayKey()
  const next = Math.min(22 * 60, (Math.floor(nowMin() / 60) + 1) * 60)
  return {
    kind,
    title: '',
    location: '',
    notes: '',
    url: '',
    allDay: false,
    start: today,
    startTime: fromMin(next),
    end: today,
    endTime: fromMin(next + 60),
    travel: 0,
    hasDate: false,
    date: today,
    hasTime: false,
    time: '09:00',
  }
}

function draftFor(target: SheetTarget, records: ReturnType<typeof useData.getState>['records']): Draft | null {
  if (target.mode === 'new') {
    const d = blank(target.kind)
    d.title = target.title ?? ''
    if (target.date) {
      d.start = d.end = d.date = target.date
      d.hasDate = target.kind === 'task' && Boolean(target.date)
    }
    if (target.min !== undefined) {
      d.startTime = fromMin(target.min)
      d.endTime = target.min + 60 >= 24 * 60 ? '23:59' : fromMin(target.min + 60)
      if (target.kind === 'task') {
        d.hasTime = true
        d.time = fromMin(target.min)
      }
    }
    if (target.endMin !== undefined) d.endTime = fromMin(target.endMin)
    if (target.endDate) d.end = target.endDate
    if (target.repeat) d.repeat = target.repeat
    d.listName = target.listName
    d.flagged = target.flagged
    return d
  }
  const rec = records[target.recId]
  if (!rec || rec.deleted) return null
  if (rec.kind === 'event') {
    const e = rec.data as unknown as CalEvent
    const f = eventOn(e, target.occDate ?? e.start)
    return {
      ...blank('event'),
      title: f.title,
      location: f.location ?? '',
      notes: f.notes ?? '',
      url: f.url ?? '',
      allDay: f.allDay,
      start: f.start,
      startTime: f.startTime || '09:00',
      end: f.end,
      endTime: f.endTime || '10:00',
      travel: f.travel ?? 0,
      repeat: e.repeat,
      sphere: e.sphere,
      calendar: e.calendar,
    }
  }
  const t = rec.data as unknown as Task
  return {
    ...blank('task'),
    title: t.title,
    notes: t.notes ?? '',
    url: t.url ?? '',
    hasDate: Boolean(t.date),
    date: t.date ?? todayKey(),
    hasTime: Boolean(t.time),
    time: t.time ?? '09:00',
    repeat: t.repeat,
    sphere: t.sphere,
  }
}

const clean = (s: string) => s.trim() || undefined

function eventFields(d: Draft): EventFields {
  let end = d.end < d.start ? d.start : d.end
  let endTime = d.endTime
  if (!d.allDay && end === d.start && toMin(endTime) <= toMin(d.startTime)) {
    const m = toMin(d.startTime) + 60
    if (m >= 24 * 60) {
      end = addDays(d.start, 1)
      endTime = fromMin(m - 24 * 60)
    } else endTime = fromMin(m)
  }
  return {
    title: d.title.trim(),
    allDay: d.allDay,
    start: d.start,
    startTime: d.allDay ? undefined : d.startTime,
    end,
    endTime: d.allDay ? undefined : endTime,
    location: clean(d.location),
    notes: clean(d.notes),
    url: clean(d.url),
    travel: !d.allDay && d.travel ? d.travel : undefined,
  }
}

const sameRepeat = (a?: Repeat, b?: Repeat) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** One sheet for new and existing events and tasks, with Apple's fields and words. */
export function ItemSheet() {
  const target = useSheet((s) => s.target)
  if (!target) return null
  return <SheetBody key={target.n} target={target} />
}

function SheetBody({ target }: { target: SheetTarget }) {
  const records = useData((s) => s.records)
  const { add, update } = useData.getState()
  const [draft, setDraft] = useState<Draft | null>(() => draftFor(target, useData.getState().records))
  const [screen, setScreen] = useState<Screen>('main')
  const [initial] = useState(draft)
  const [asking, setAsking] = useState<null | 'save' | 'delete'>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSheet()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!draft) return null
  const isNew = target.mode === 'new'
  const editId = target.mode === 'edit' ? target.recId : null
  const occDate = target.mode === 'edit' ? target.occDate : undefined
  const original = editId ? records[editId] : null
  const originalEvent = original?.kind === 'event' ? (original.data as unknown as CalEvent) : null
  const isEvent = draft.kind === 'event'
  const repeatStart = isEvent ? draft.start : draft.date
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d))

  const setStart = (start: string) => {
    // Like Apple: moving the start moves the end with it.
    const span = diffDays(draft.start, draft.end)
    // A rule picked in this sheet follows the new date; an existing series is changed via "this / future".
    const repeat = isNew || !originalEvent?.repeat ? followStart(draft.repeat, draft.start, start) : draft.repeat
    set({ start, end: addDays(start, Math.max(0, span)), repeat })
  }
  const setStartTime = (startTime: string) => {
    if (!startTime) return
    const length = toMin(draft.endTime) - toMin(draft.startTime)
    const endMin = toMin(startTime) + (draft.start === draft.end && length > 0 ? length : 60)
    set({ startTime, endTime: draft.start === draft.end ? fromMin(Math.min(endMin, 23 * 60 + 59)) : draft.endTime })
  }

  const saveEvent = (scope?: 'this' | 'future') => {
    const fields = eventFields(draft)
    // The sphere is the same for every date of a series.
    const sphere = draft.sphere
    if (isNew) {
      add<CalEvent>('event', { ...fields, repeat: draft.repeat, sphere, createdAt: Date.now() })
    } else if (editId && originalEvent) {
      if (!originalEvent.repeat || !occDate) {
        update<CalEvent>(editId, { ...fields, repeat: draft.repeat, sphere })
      } else if (scope === 'this') {
        update<CalEvent>(editId, { ...changeOne(originalEvent, occDate, fields), sphere })
      } else {
        const split = splitFuture(originalEvent, occDate, fields, draft.repeat)
        if (split) {
          update<CalEvent>(editId, { ...split.old, sphere })
          add<CalEvent>('event', { ...split.fresh, sphere })
        } else {
          update<CalEvent>(editId, { ...fields, repeat: draft.repeat, sphere })
        }
      }
    }
    closeSheet()
  }

  const saveTask = () => {
    const data: Partial<Task> = {
      title: draft.title.trim(),
      notes: clean(draft.notes),
      url: clean(draft.url),
      date: draft.hasDate ? draft.date : undefined,
      time: draft.hasDate && draft.hasTime ? draft.time : undefined,
      repeat: draft.hasDate ? draft.repeat : undefined,
      sphere: draft.sphere,
    }
    if (isNew) {
      const list = draft.listName ? listIdFor(draft.listName).id : 'inbox'
      add<Task>('task', { done: false, list, createdAt: Date.now(), ...data, ...(draft.flagged ? { flagged: true } : {}) } as Task)
    }
    else if (editId) update<Task>(editId, data)
    closeSheet()
  }

  const save = () => {
    if (!draft.title.trim()) return
    if (!isEvent) return saveTask()
    if (!isNew && originalEvent?.repeat && occDate) {
      // Only the sphere changed: it belongs to the whole series, so there's nothing to ask.
      if (initial && JSON.stringify({ ...draft, sphere: 0 }) === JSON.stringify({ ...initial, sphere: 0 })) {
        if (editId && draft.sphere !== initial.sphere) update<CalEvent>(editId, { sphere: draft.sphere })
        return closeSheet()
      }
      // Changing the rule itself only makes sense for this and future dates.
      if (!sameRepeat(originalEvent.repeat, draft.repeat)) return saveEvent('future')
      return setAsking('save')
    }
    saveEvent()
  }

  const remove = () => {
    if (!editId) return
    if (originalEvent?.repeat && occDate) return setAsking('delete')
    deleteItem(editId)
    closeSheet()
  }

  const titles: Record<Screen, string> = {
    main: isNew ? (isEvent ? 'New Event' : 'New Task') : isEvent ? 'Edit Event' : 'Edit Task',
    repeat: 'Repeat',
    custom: 'Custom',
    end: 'End Repeat',
    sphere: 'Sphere',
  }
  const back: Record<Screen, Screen> = { main: 'main', repeat: 'main', custom: 'repeat', end: 'main', sphere: 'main' }
  const auto = autoSphere(draft.title, draft.calendar)

  return (
    <div className="isheet-layer">
      <div className="isheet-backdrop" onClick={closeSheet} />
      <div className="isheet" role="dialog" aria-modal="true" aria-label={titles[screen]}>
        <div className="isheet-bar">
          {screen === 'main' ? (
            <button type="button" className="bar-btn" onClick={closeSheet}>
              Cancel
            </button>
          ) : (
            <button type="button" className="bar-btn" onClick={() => setScreen(back[screen])}>
              <ChevronLeft size={20} aria-hidden="true" /> Back
            </button>
          )}
          <b>{titles[screen]}</b>
          {screen === 'main' ? (
            <button type="button" className="bar-btn strong" onClick={save} disabled={!draft.title.trim()}>
              {isNew ? 'Add' : 'Done'}
            </button>
          ) : (
            <span className="bar-btn" />
          )}
        </div>

        <div className="isheet-body" key={screen}>
          {screen === 'main' && (
            <>
              {isNew && (
                <div className="segmented full" role="radiogroup" aria-label="Kind">
                  {(['event', 'task'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={draft.kind === k}
                      className={draft.kind === k ? 'on' : ''}
                      onClick={() => set({ kind: k, repeat: undefined, hasDate: k === 'task' ? draft.hasDate || Boolean(target.mode === 'new' && target.date) : draft.hasDate })}
                    >
                      {k === 'event' ? 'Event' : 'Task'}
                    </button>
                  ))}
                </div>
              )}

              <div className="grp">
                <input className="fr-input title" placeholder="Title" aria-label="Title" value={draft.title} onChange={(e) => set({ title: e.target.value })} enterKeyHint="done" />
                {isEvent ? (
                  <input className="fr-input" placeholder="Location" aria-label="Location" value={draft.location} onChange={(e) => set({ location: e.target.value })} />
                ) : (
                  <textarea className="fr-input" placeholder="Notes" aria-label="Notes" rows={2} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
                )}
              </div>

              {isEvent ? (
                <>
                  <div className="grp">
                    <label className="fr">
                      <span>All-day</span>
                      <input type="checkbox" className="switch" checked={draft.allDay} onChange={(e) => set({ allDay: e.target.checked })} />
                    </label>
                    <div className="fr">
                      <span>Starts</span>
                      <span className="fr-pair">
                        <input type="date" className="inline-input" aria-label="Start date" value={draft.start} onChange={(e) => e.target.value && setStart(e.target.value)} />
                        {!draft.allDay && <input type="time" className="inline-input" aria-label="Start time" value={draft.startTime} onChange={(e) => setStartTime(e.target.value)} />}
                      </span>
                    </div>
                    <div className="fr">
                      <span>Ends</span>
                      <span className="fr-pair">
                        <input type="date" className="inline-input" aria-label="End date" value={draft.end} min={draft.start} onChange={(e) => e.target.value && set({ end: e.target.value })} />
                        {!draft.allDay && <input type="time" className="inline-input" aria-label="End time" value={draft.endTime} onChange={(e) => e.target.value && set({ endTime: e.target.value })} />}
                      </span>
                    </div>
                    {!draft.allDay && (
                      <label className="fr">
                        <span>Travel Time</span>
                        <select className="inline-select" value={draft.travel} onChange={(e) => set({ travel: Number(e.target.value) })}>
                          {TRAVEL.map((m) => (
                            <option key={m} value={m}>
                              {travelLabel(m)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  <RepeatRows draft={draft} start={repeatStart} setScreen={setScreen} />
                  <SphereRow choice={draft.sphere} auto={auto} onOpen={() => setScreen('sphere')} />
                  <div className="grp">
                    <input className="fr-input" placeholder="URL" aria-label="URL" type="url" inputMode="url" value={draft.url} onChange={(e) => set({ url: e.target.value })} />
                    <textarea className="fr-input" placeholder="Notes" aria-label="Notes" rows={3} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
                  </div>
                </>
              ) : (
                <>
                  <div className="grp">
                    <label className="fr">
                      <span>
                        Date
                        {draft.hasDate && <small className="fr-sub">{draft.date === todayKey() ? 'Today' : ''}</small>}
                      </span>
                      <input type="checkbox" className="switch" checked={draft.hasDate} onChange={(e) => set({ hasDate: e.target.checked, hasTime: e.target.checked && draft.hasTime })} />
                    </label>
                    {draft.hasDate && (
                      <div className="fr">
                        <span />
                        <input type="date" className="inline-input" aria-label="Date" value={draft.date} onChange={(e) => e.target.value && set({ date: e.target.value, repeat: followStart(draft.repeat, draft.date, e.target.value) })} />
                      </div>
                    )}
                    <label className="fr">
                      <span>Time</span>
                      <input type="checkbox" className="switch" checked={draft.hasTime} onChange={(e) => set({ hasTime: e.target.checked, hasDate: e.target.checked || draft.hasDate })} />
                    </label>
                    {draft.hasTime && (
                      <div className="fr">
                        <span />
                        <input type="time" className="inline-input" aria-label="Time" value={draft.time} onChange={(e) => e.target.value && set({ time: e.target.value })} />
                      </div>
                    )}
                  </div>
                  {draft.hasDate && <RepeatRows draft={draft} start={repeatStart} setScreen={setScreen} />}
                  <SphereRow choice={draft.sphere} auto={auto} onOpen={() => setScreen('sphere')} />
                  <div className="grp">
                    <input className="fr-input" placeholder="URL" aria-label="URL" type="url" inputMode="url" value={draft.url} onChange={(e) => set({ url: e.target.value })} />
                  </div>
                  {!draft.hasDate && <p className="sheet-note">Without a date, it stays in the Inbox.</p>}
                </>
              )}

              {!isNew && (
                <div className="grp">
                  <button type="button" className="fr danger" onClick={remove}>
                    {isEvent ? 'Delete Event' : 'Delete Task'}
                  </button>
                </div>
              )}
            </>
          )}

          {screen === 'repeat' && <RepeatList start={repeatStart} value={draft.repeat} onChange={(repeat) => set({ repeat })} onCustom={() => setScreen('custom')} />}
          {screen === 'custom' && <RepeatCustom start={repeatStart} value={draft.repeat} isTask={!isEvent} onChange={(repeat) => set({ repeat })} />}
          {screen === 'sphere' && <SphereList choice={draft.sphere} auto={auto} onChange={(sphere) => set({ sphere })} />}
          {screen === 'end' && draft.repeat && <EndRepeat start={repeatStart} value={draft.repeat} onChange={(repeat) => set({ repeat })} />}
        </div>
      </div>

      {asking && (
        <ScopeChoice
          verb={asking === 'save' ? 'Save' : 'Delete'}
          onCancel={() => setAsking(null)}
          onPick={(scope) => {
            setAsking(null)
            if (asking === 'save') saveEvent(scope)
            else if (editId) {
              deleteItem(editId, occDate, scope)
              closeSheet()
            }
          }}
        />
      )}
    </div>
  )
}

function SphereRow({ choice, auto, onOpen }: { choice?: SphereChoice; auto: SphereId | null; onOpen: () => void }) {
  const shown = choice === undefined ? auto : choice === 'none' ? null : choice
  return (
    <div className="grp">
      <button type="button" className="fr" onClick={onOpen}>
        <span>
          Sphere
          {choice === undefined && <small className="fr-sub">Automatic</small>}
        </span>
        <span className="v">
          {shown && <i className="sphere-dot" data-sphere={shown} aria-hidden="true" />}
          {sphereName(shown)}
        </span>
      </button>
    </div>
  )
}

/** Automatic, the ten spheres, or none. */
function SphereList({ choice, auto, onChange }: { choice?: SphereChoice; auto: SphereId | null; onChange: (c: SphereChoice | undefined) => void }) {
  const row = (value: SphereChoice | undefined, label: string, dot: SphereId | null, sub?: string) => (
    <button key={value ?? 'auto'} type="button" className="fr" aria-pressed={choice === value} onClick={() => onChange(value)}>
      <span className="fr-sphere">
        {dot ? <i className="sphere-dot" data-sphere={dot} aria-hidden="true" /> : <i className="sphere-dot blank" aria-hidden="true" />}
        {label}
        {sub && <small className="fr-sub">{sub}</small>}
      </span>
      {choice === value && <Check size={18} className="check" aria-hidden="true" />}
    </button>
  )
  return (
    <>
      <div className="grp">{row(undefined, 'Automatic', auto, auto ? sphereName(auto) : 'None fits the title yet')}</div>
      <div className="grp">
        {SPHERES.map((s) => row(s.id, s.name, s.id))}
        {row('none', 'None', null)}
      </div>
      <p className="sheet-note">Automatic follows the calendar it came from, or the words and emoji in its title.</p>
    </>
  )
}

function RepeatRows({ draft, start, setScreen }: { draft: Draft; start: string; setScreen: (s: Screen) => void }) {
  return (
    <div className="grp">
      <button type="button" className="fr" onClick={() => setScreen('repeat')}>
        <span>Repeat</span>
        <span className="v">{describe(draft.repeat, start)}</span>
      </button>
      {draft.repeat && (
        <button type="button" className="fr" onClick={() => setScreen('end')}>
          <span>End Repeat</span>
          <span className="v">{endRepeatLabel(draft.repeat)}</span>
        </button>
      )}
    </div>
  )
}
