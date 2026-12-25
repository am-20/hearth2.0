import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { useData } from './store'
import type { Rec } from './types'

/**
 * Keeps this device and the `records` table in step.
 *
 * - Every edit is saved on the device first, so the app never waits for the network.
 * - Edits are sent shortly after they happen; changes from other devices are fetched
 *   when the app comes to the front, when the connection returns, and every minute.
 * - Each record syncs on its own and the newer edit wins (the server enforces this too).
 */

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'setup' | 'error'

interface SyncState {
  status: SyncStatus
  lastSynced: number | null
  message: string | null
}

export const useSync = create<SyncState>()(() => ({
  status: supabase ? 'syncing' : 'local',
  lastSynced: null,
  message: null,
}))

const TABLE = 'records'
// Not "hearth-sync": the old Hearth used that name on the same address.
const META_KEY = 'hearth2-sync'
const PUSH_DELAY = 600
const POLL = 60_000
const FULL_PULL_EVERY = 24 * 60 * 60 * 1000
const PAGE = 1000
// Writes from two devices can commit out of order, so each pull looks a little before the cursor.
const OVERLAP = 50

interface Meta {
  userId: string
  /** Highest server sequence number fetched so far. */
  cursor: number
  /** When everything was last fetched from scratch. */
  fullAt: number
}

interface Row {
  id: string
  kind: string
  data: Record<string, unknown>
  updated_at: number
  deleted: boolean
  seq: number
}

let userId: string | null = null
let meta: Meta | null = null
let running = false
let again = false
let pushTimer: number | undefined
let cleanups: (() => void)[] = []

const setStatus = (status: SyncStatus, message: string | null = null) =>
  useSync.setState((s) => ({ status, message, lastSynced: status === 'synced' ? Date.now() : s.lastSynced }))

/** Reads the saved sync bookmark; anything unexpected starts over from scratch. */
export function readMeta(raw: string | null, forUser: string): Meta {
  try {
    const m = JSON.parse(raw ?? 'null') as Partial<Meta> | null
    if (m && m.userId === forUser && Number.isFinite(m.cursor) && Number.isFinite(m.fullAt)) {
      return { userId: forUser, cursor: m.cursor as number, fullAt: m.fullAt as number }
    }
  } catch {
    // Start fresh.
  }
  return { userId: forUser, cursor: 0, fullAt: 0 }
}

function loadMeta(forUser: string): Meta {
  try {
    return readMeta(localStorage.getItem(META_KEY), forUser)
  } catch {
    return readMeta(null, forUser)
  }
}

function saveMeta() {
  try {
    if (meta) localStorage.setItem(META_KEY, JSON.stringify(meta))
  } catch {
    // Not saved: the next launch fetches a little more than needed.
  }
}

export function startSync(id: string) {
  if (!supabase) return
  if (userId === id) {
    void syncNow()
    return
  }
  stopSync()
  userId = id
  meta = loadMeta(id)
  useData.getState().claim(id)

  const schedule = () => {
    window.clearTimeout(pushTimer)
    pushTimer = window.setTimeout(() => void syncNow(), PUSH_DELAY)
  }
  const unsubscribe = useData.subscribe((s, prev) => {
    if (s.dirty !== prev.dirty && s.dirty.length) schedule()
  })
  const onVisible = () => {
    if (document.visibilityState === 'visible') void syncNow()
  }
  const onOnline = () => void syncNow()
  const onOffline = () => setStatus('offline')
  const poll = window.setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow()
  }, POLL)
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOffline)
  cleanups = [
    unsubscribe,
    () => document.removeEventListener('visibilitychange', onVisible),
    () => window.removeEventListener('online', onOnline),
    () => window.removeEventListener('offline', onOffline),
    () => window.clearInterval(poll),
    () => window.clearTimeout(pushTimer),
  ]
  void syncNow()
}

export function stopSync() {
  cleanups.forEach((f) => f())
  cleanups = []
  userId = null
  meta = null
}

export async function syncNow() {
  if (!supabase || !userId) return
  if (running) {
    again = true
    return
  }
  if (!navigator.onLine) {
    setStatus('offline')
    return
  }
  running = true
  if (useSync.getState().status !== 'synced') setStatus('syncing')
  try {
    do {
      again = false
      await push()
      await pull()
    } while (again)
    setStatus('synced')
  } catch (err) {
    report(err)
  } finally {
    running = false
  }
}

async function push() {
  const { records, dirty } = useData.getState()
  if (!supabase || !userId || !dirty.length) return
  const recs = dirty.map((id) => records[id]).filter((r): r is Rec => Boolean(r))
  for (let i = 0; i < recs.length; i += 500) {
    const batch = recs.slice(i, i + 500)
    const rows = batch.map((r) => ({
      user_id: userId,
      id: r.id,
      kind: r.kind,
      data: r.data,
      updated_at: r.updatedAt,
      deleted: Boolean(r.deleted),
    }))
    const { error } = await supabase.from(TABLE).upsert(rows, { onConflict: 'user_id,id' })
    if (error) throw error
    useData.getState().sent(batch.map((r) => [r.id, r.updatedAt]))
  }
}

async function pull() {
  if (!supabase || !userId || !meta) return
  const full = Date.now() - meta.fullAt > FULL_PULL_EVERY
  let from = full ? 0 : Math.max(0, meta.cursor - OVERLAP)
  for (;;) {
    const { data, error } = await supabase
      .from(TABLE)
      .select('id,kind,data,updated_at,deleted,seq')
      .eq('user_id', userId)
      .gt('seq', from)
      .order('seq')
      .limit(PAGE)
    if (error) throw error
    const rows = (data ?? []) as Row[]
    useData.getState().receive(
      rows.map((r) => ({ id: r.id, kind: r.kind, data: r.data ?? {}, updatedAt: Number(r.updated_at), deleted: r.deleted || undefined })),
    )
    if (rows.length) from = Number(rows[rows.length - 1].seq)
    if (rows.length < PAGE) break
  }
  meta = { ...meta, cursor: Math.max(full ? from : meta.cursor, from), fullAt: full ? Date.now() : meta.fullAt }
  saveMeta()
}

function report(err: unknown) {
  const e = err as { code?: string; message?: string }
  const msg = e?.message ?? String(err)
  if (e?.code === '42P01' || e?.code === 'PGRST205' || /could not find the table/i.test(msg)) {
    setStatus('setup', 'The records table is not in Supabase yet. Run supabase/schema.sql once.')
  } else if (!navigator.onLine || /fetch|network|load failed/i.test(msg)) {
    setStatus('offline')
  } else {
    setStatus('error', msg)
  }
}
