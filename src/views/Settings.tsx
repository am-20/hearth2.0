import { useEffect, useState } from 'react'
import { syncNow, useSync, type SyncStatus } from '../data/sync'
import { ago } from '../lib/date'
import { useLook, type LookChoice } from '../lib/look'
import { supabase } from '../lib/supabase'
import { ViewHead } from '../shell/Shell'
import { ImportCalendar } from './ImportCalendar'
import { LockScreenAdd } from './LockScreenAdd'

const LOOKS: { value: LookChoice; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'paper', label: 'Paper' },
  { value: 'night', label: 'Night' },
]

const STATUS: Record<SyncStatus, string> = {
  local: 'This copy keeps everything on this device only.',
  syncing: 'Syncing…',
  synced: 'Up to date',
  offline: 'Offline. Changes are saved here and sync when you are back online.',
  setup: 'Sync is not set up yet.',
  error: 'Sync hit a problem. Your changes are safe on this device.',
}

export function Settings() {
  const { choice, choose } = useLook()
  const { status, lastSynced, message } = useSync()
  const [email, setEmail] = useState<string | null>(null)

  useEffect(() => {
    void supabase?.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null))
  }, [])

  return (
    <>
      <ViewHead title="Settings" settings={false} />

      <section className="group">
        <h2 className="group-title">Look</h2>
        <div className="segmented" role="radiogroup" aria-label="Look">
          {LOOKS.map((l) => (
            <button
              key={l.value}
              type="button"
              role="radio"
              aria-checked={choice === l.value}
              className={choice === l.value ? 'on' : ''}
              onClick={() => choose(l.value)}
            >
              {l.label}
            </button>
          ))}
        </div>
        <p className="hint">Auto uses Paper from 07:00 and Night from 19:00.</p>
      </section>

      <ImportCalendar />

      <LockScreenAdd />

      {supabase && (
        <section className="group">
          <h2 className="group-title">Sync</h2>
          <p>
            {STATUS[status]}
            {status === 'synced' && lastSynced ? ` · ${ago(lastSynced)}` : ''}
          </p>
          {message && <p className="hint">{message}</p>}
          <button type="button" className="btn" onClick={() => void syncNow()} disabled={status === 'syncing'}>
            Sync now
          </button>
        </section>
      )}

      {supabase && (
        <section className="group">
          <h2 className="group-title">Account</h2>
          {email && <p>{email}</p>}
          <button type="button" className="btn" onClick={() => void supabase?.auth.signOut()}>
            Sign out
          </button>
        </section>
      )}

      <p className="hint about">Hearth · build {__BUILD__}</p>
    </>
  )
}
