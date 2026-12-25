import { CalendarPlus } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { readIcs, type IcsResult } from '../cal/ics'
import { ofKind, useData } from '../data/store'
import type { CalEvent } from '../data/types'
import { go } from '../lib/router'

const FROM = '2026-01-01'
const TO = '2027-12-31'

type Step =
  | { name: 'start' }
  | { name: 'reading' }
  | { name: 'preview'; result: IcsResult; fresh: IcsResult['events']; already: number; saving?: boolean }
  | { name: 'done'; count: number }
  | { name: 'error'; message: string }

const n = (count: number) => count.toLocaleString('en-GB')

/** One-time move from Apple Calendar: pick the exported .ics files, check, import. */
export function ImportCalendar() {
  const [step, setStep] = useState<Step>({ name: 'start' })

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    if (!files.length) return
    setStep({ name: 'reading' })
    try {
      const texts = await Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })))
      const result = readIcs(texts, FROM, TO)
      if (!result.events.length && !result.outside) {
        setStep({ name: 'error', message: 'No events found. Choose the .ics files that Calendar exported.' })
        return
      }
      const known = new Set(ofKind<CalEvent>(useData.getState().records, 'event').map((r) => r.data.icsUid))
      const fresh = result.events.filter((ev) => !known.has(ev.icsUid))
      setStep({ name: 'preview', result, fresh, already: result.events.length - fresh.length })
    } catch {
      setStep({ name: 'error', message: 'That file could not be read. Choose the .ics files that Calendar exported.' })
    }
  }

  const run = () => {
    if (step.name !== 'preview' || step.saving) return
    setStep({ ...step, saving: true })
    const before = useData.getState()
    try {
      useData.getState().addMany<CalEvent>('event', step.fresh)
      setStep({ name: 'done', count: step.fresh.length })
    } catch {
      // The device ran out of room to save them: take them out again so nothing is half added.
      try {
        useData.setState({ records: before.records, dirty: before.dirty })
      } catch {
        // Saving the smaller copy failed too; the in-memory copy is already back as it was.
      }
      setStep({
        name: 'error',
        message: `This device doesn't have room to save ${n(step.fresh.length)} events at once, so nothing was added. Try one calendar at a time.`,
      })
    }
  }

  const chooser = (label: string) => (
    <label className="btn file-btn">
      <CalendarPlus size={18} aria-hidden="true" /> {label}
      <input type="file" accept=".ics,text/calendar" multiple onChange={pick} className="visually-hidden" />
    </label>
  )

  return (
    <section className="group">
      <h2 className="group-title">Import from Apple Calendar</h2>

      {(step.name === 'start' || step.name === 'error') && (
        <>
          <p>Bring over your events from 2026 and 2027. Repeating events come over whole, with their changed and deleted dates.</p>
          <ol className="steps">
            <li>On a Mac, open Calendar and click a calendar in the list on the left.</li>
            <li>Choose File → Export → Export…, and save the file.</li>
            <li>Do this for each calendar, then choose all the files here.</li>
          </ol>
          {step.name === 'error' && (
            <p className="auth-error" role="alert">
              {step.message}
            </p>
          )}
          {chooser('Choose calendar files')}
        </>
      )}

      {step.name === 'reading' && <p aria-live="polite">Reading…</p>}

      {step.name === 'preview' && (
        <div className="import-preview" aria-live="polite">
          <p className="import-big">
            {step.fresh.length ? `${n(step.fresh.length)} events to import` : 'Nothing new to import'}
          </p>
          <ul className="import-facts">
            <li>From {step.result.calendars.join(', ')}</li>
            {step.fresh.some((e) => e.repeat) && <li>{n(step.fresh.filter((e) => e.repeat).length)} of them repeat</li>}
            {step.already > 0 && <li>{n(step.already)} already in Hearth, left as they are</li>}
            {step.result.outside > 0 && <li>{n(step.result.outside)} from other years left out</li>}
          </ul>
          {step.result.simplified.length > 0 && (
            <p className="hint">
              Some repeat rules use options Hearth doesn't have, so they come over as close as possible. Check these after importing:{' '}
              {step.result.simplified.slice(0, 8).join(', ')}
              {step.result.simplified.length > 8 ? ` and ${step.result.simplified.length - 8} more` : ''}.
            </p>
          )}
          <div className="import-actions">
            {step.fresh.length > 0 && (
              <button type="button" className="btn primary" onClick={run} disabled={step.saving}>
                Import {n(step.fresh.length)} events
              </button>
            )}
            <button type="button" className="btn" onClick={() => setStep({ name: 'start' })}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {step.name === 'done' && (
        <>
          <p aria-live="polite">Imported {n(step.count)} events. They sync to your other devices in a moment.</p>
          <div className="import-actions">
            <button type="button" className="btn primary" onClick={() => go('today')}>
              Open calendar
            </button>
            {chooser('Import more')}
          </div>
        </>
      )}
    </section>
  )
}
