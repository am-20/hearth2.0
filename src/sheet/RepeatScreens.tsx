import { Check, Minus, Plus } from 'lucide-react'
import { DAY_NAMES, describe, MONTH_NAMES, POS_NAMES, PRESETS, presetOf, presetRule, type Freq, type PosDay, type Repeat } from '../cal/repeat'
import { parts, weekday, type DateKey } from '../lib/dates'

const FREQS: { value: Freq; label: string; unit: string }[] = [
  { value: 'daily', label: 'Daily', unit: 'day' },
  { value: 'weekly', label: 'Weekly', unit: 'week' },
  { value: 'monthly', label: 'Monthly', unit: 'month' },
  { value: 'yearly', label: 'Yearly', unit: 'year' },
]
const WEEK = [1, 2, 3, 4, 5, 6, 0]
const POS = [1, 2, 3, 4, 5, -1]
const POS_DAYS: PosDay[] = [1, 2, 3, 4, 5, 6, 0, 'day', 'weekday', 'weekend']
const posDayLabel = (d: PosDay) => (d === 'day' ? 'day' : d === 'weekday' ? 'weekday' : d === 'weekend' ? 'weekend day' : DAY_NAMES[d])

/** Never, Every Day, … Every Year, and Custom: Apple's list. */
export function RepeatList({
  start,
  value,
  onChange,
  onCustom,
}: {
  start: DateKey
  value: Repeat | undefined
  onChange: (r: Repeat | undefined) => void
  onCustom: () => void
}) {
  const current = presetOf(value, start)
  return (
    <>
      <div className="grp">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            className="fr"
            onClick={() => {
              const rule = presetRule(p, start)
              // Keep End repeat and "after done" when switching presets.
              onChange(rule && value ? { ...rule, until: value.until, count: value.count, afterDone: value.afterDone } : rule)
            }}
          >
            <span>{p}</span>
            {current === p && <Check size={18} className="check" aria-label="Selected" />}
          </button>
        ))}
      </div>
      <div className="grp">
        <button type="button" className="fr" onClick={onCustom}>
          <span>Custom</span>
          <span className="v">{current === 'Custom' ? describe(value, start) : ''}</span>
        </button>
      </div>
    </>
  )
}

/** Custom: frequency, every N, and the days, dates or months. */
export function RepeatCustom({
  start,
  value,
  isTask,
  onChange,
}: {
  start: DateKey
  value: Repeat | undefined
  isTask: boolean
  onChange: (r: Repeat) => void
}) {
  const r: Repeat = value ?? { freq: 'weekly', interval: 1, days: [weekday(start)] }
  const set = (patch: Partial<Repeat>) => onChange({ ...r, ...patch })
  const unit = FREQS.find((f) => f.value === r.freq)!.unit
  const days = r.days?.length ? r.days : [weekday(start)]
  const monthDays = r.monthDays?.length ? r.monthDays : [parts(start).day]
  const months = r.months?.length ? r.months : [parts(start).month0 + 1]
  const onThe = Boolean(r.pos)
  const toggle = (list: number[], x: number) => (list.includes(x) ? (list.length > 1 ? list.filter((y) => y !== x) : list) : [...list, x])

  const switchFreq = (freq: Freq) =>
    onChange({
      freq,
      interval: r.interval,
      until: r.until,
      count: r.count,
      afterDone: r.afterDone,
      ...(freq === 'weekly' ? { days: [weekday(start)] } : {}),
    })

  return (
    <>
      <div className="segmented full" role="radiogroup" aria-label="Frequency">
        {FREQS.map((f) => (
          <button key={f.value} type="button" role="radio" aria-checked={r.freq === f.value} className={r.freq === f.value ? 'on' : ''} onClick={() => switchFreq(f.value)}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="grp">
        <div className="fr">
          <span>Every</span>
          <span className="stepper">
            <button type="button" aria-label="Fewer" onClick={() => set({ interval: Math.max(1, r.interval - 1) })}>
              <Minus size={16} aria-hidden="true" />
            </button>
            <b>
              {r.interval} {unit}
              {r.interval > 1 ? 's' : ''}
            </b>
            <button type="button" aria-label="More" onClick={() => set({ interval: Math.min(999, r.interval + 1) })}>
              <Plus size={16} aria-hidden="true" />
            </button>
          </span>
        </div>
      </div>

      {r.freq === 'weekly' && !r.afterDone && (
        <div className="day-picks" role="group" aria-label="Days">
          {WEEK.map((d) => (
            <button key={d} type="button" aria-pressed={days.includes(d)} aria-label={DAY_NAMES[d]} onClick={() => set({ days: toggle(days, d) })}>
              {DAY_NAMES[d].slice(0, 3)}
            </button>
          ))}
        </div>
      )}

      {r.freq === 'monthly' && !r.afterDone && (
        <>
          <div className="segmented full" role="radiogroup" aria-label="Monthly">
            <button type="button" role="radio" aria-checked={!onThe} className={!onThe ? 'on' : ''} onClick={() => set({ pos: undefined, posDay: undefined, monthDays })}>
              Each
            </button>
            <button type="button" role="radio" aria-checked={onThe} className={onThe ? 'on' : ''} onClick={() => set({ pos: 1, posDay: weekday(start), monthDays: undefined })}>
              On the…
            </button>
          </div>
          {onThe ? (
            <PosPicker r={r} set={set} />
          ) : (
            <div className="date-picks" role="group" aria-label="Dates">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <button key={d} type="button" aria-pressed={monthDays.includes(d)} onClick={() => set({ monthDays: toggle(monthDays, d) })}>
                  {d}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {r.freq === 'yearly' && !r.afterDone && (
        <>
          <div className="month-picks" role="group" aria-label="Months">
            {MONTH_NAMES.map((m, i) => (
              <button key={m} type="button" aria-pressed={months.includes(i + 1)} onClick={() => set({ months: toggle(months, i + 1) })}>
                {m.slice(0, 3)}
              </button>
            ))}
          </div>
          <div className="grp">
            <label className="fr">
              <span>Days of week</span>
              <input type="checkbox" className="switch" checked={onThe} onChange={(e) => set(e.target.checked ? { pos: 1, posDay: weekday(start) } : { pos: undefined, posDay: undefined })} />
            </label>
          </div>
          {onThe && <PosPicker r={r} set={set} />}
        </>
      )}

      {isTask && (
        <div className="grp">
          <label className="fr">
            <span>Count from when it's done</span>
            <input type="checkbox" className="switch" checked={Boolean(r.afterDone)} onChange={(e) => set({ afterDone: e.target.checked || undefined })} />
          </label>
        </div>
      )}

      <p className="sheet-note">{describe(r, start)}.</p>
    </>
  )
}

function PosPicker({ r, set }: { r: Repeat; set: (p: Partial<Repeat>) => void }) {
  return (
    <div className="grp pos-picker">
      <select aria-label="Which" value={r.pos ?? 1} onChange={(e) => set({ pos: Number(e.target.value) })}>
        {POS.map((p) => (
          <option key={p} value={p}>
            {POS_NAMES[p]}
          </option>
        ))}
      </select>
      <select
        aria-label="Day"
        value={String(r.posDay ?? 1)}
        onChange={(e) => {
          const v = e.target.value
          set({ posDay: /^\d$/.test(v) ? Number(v) : (v as PosDay) })
        }}
      >
        {POS_DAYS.map((d) => (
          <option key={String(d)} value={String(d)}>
            {posDayLabel(d)}
          </option>
        ))}
      </select>
    </div>
  )
}

/** End repeat: never, on a date, or after a number of times. */
export function EndRepeat({ start, value, onChange }: { start: DateKey; value: Repeat; onChange: (r: Repeat) => void }) {
  const mode = value.until ? 'date' : value.count ? 'count' : 'never'
  const set = (patch: Partial<Repeat>) => {
    const next = { ...value, ...patch }
    if (next.until === undefined) delete next.until
    if (next.count === undefined) delete next.count
    onChange(next)
  }
  return (
    <>
      <div className="grp">
        <button type="button" className="fr" onClick={() => set({ until: undefined, count: undefined })}>
          <span>Never</span>
          {mode === 'never' && <Check size={18} className="check" aria-label="Selected" />}
        </button>
        <button type="button" className="fr" onClick={() => mode !== 'date' && set({ until: start, count: undefined })}>
          <span>On date</span>
          {mode === 'date' && <Check size={18} className="check" aria-label="Selected" />}
        </button>
        {mode === 'date' && (
          <label className="fr">
            <span>Ends on</span>
            <input type="date" className="inline-input" value={value.until} min={start} onChange={(e) => e.target.value && set({ until: e.target.value })} />
          </label>
        )}
        <button type="button" className="fr" onClick={() => mode !== 'count' && set({ count: 10, until: undefined })}>
          <span>After a number of times</span>
          {mode === 'count' && <Check size={18} className="check" aria-label="Selected" />}
        </button>
        {mode === 'count' && (
          <div className="fr">
            <span>Times</span>
            <span className="stepper">
              <button type="button" aria-label="Fewer" onClick={() => set({ count: Math.max(1, (value.count ?? 1) - 1) })}>
                <Minus size={16} aria-hidden="true" />
              </button>
              <b>{value.count}</b>
              <button type="button" aria-label="More" onClick={() => set({ count: Math.min(999, (value.count ?? 1) + 1) })}>
                <Plus size={16} aria-hidden="true" />
              </button>
            </span>
          </div>
        )}
      </div>
    </>
  )
}
