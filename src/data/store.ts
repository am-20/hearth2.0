import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { newId } from '../lib/id'
import { applyRemote, nextStamp, type Records } from './merge'
import type { Rec } from './types'

interface DataState {
  /** The account these records belong to. */
  owner: string | null
  records: Records
  /** Ids edited on this device and not yet on the server. */
  dirty: string[]
  add: <T extends object>(kind: string, data: T) => string
  /** Adds many records in one go (an import), saving and syncing once. */
  addMany: <T extends object>(kind: string, items: T[]) => string[]
  update: <T extends object>(id: string, patch: Partial<T>) => void
  remove: (id: string) => void
  /** Brings a removed record back, for Undo. */
  restore: (id: string, kind: string, data: Record<string, unknown>) => void
  /** Records from the server. */
  receive: (remote: Rec[]) => void
  /** These edits reached the server; ids edited again since stay pending. */
  sent: (stamps: [string, number][]) => void
  /** Makes this device's data belong to the signed-in account. */
  claim: (userId: string) => void
}

// Always a new array, so sync sees every edit, including a second edit to a record not yet sent.
const markDirty = (dirty: string[], id: string) => (dirty.includes(id) ? [...dirty] : [...dirty, id])

export const useData = create<DataState>()(
  persist(
    (set, get) => ({
      owner: null,
      records: {},
      dirty: [],
      add(kind, data) {
        const id = newId()
        const rec: Rec = { id, kind, data: { ...data } as Record<string, unknown>, updatedAt: nextStamp(undefined) }
        set((s) => ({ records: { ...s.records, [id]: rec }, dirty: markDirty(s.dirty, id) }))
        return id
      },
      addMany(kind, items) {
        if (!items.length) return []
        const added: Records = {}
        const now = Date.now()
        for (const data of items) {
          const id = newId()
          added[id] = { id, kind, data: { ...data } as Record<string, unknown>, updatedAt: now }
        }
        set((s) => ({ records: { ...s.records, ...added }, dirty: [...s.dirty, ...Object.keys(added)] }))
        return Object.keys(added)
      },
      update(id, patch) {
        const prev = get().records[id]
        if (!prev || prev.deleted) return
        const rec: Rec = { ...prev, data: { ...prev.data, ...patch }, updatedAt: nextStamp(prev.updatedAt) }
        set((s) => ({ records: { ...s.records, [id]: rec }, dirty: markDirty(s.dirty, id) }))
      },
      remove(id) {
        const prev = get().records[id]
        if (!prev || prev.deleted) return
        const rec: Rec = { id, kind: prev.kind, data: {}, deleted: true, updatedAt: nextStamp(prev.updatedAt) }
        set((s) => ({ records: { ...s.records, [id]: rec }, dirty: markDirty(s.dirty, id) }))
      },
      restore(id, kind, data) {
        const prev = get().records[id]
        const rec: Rec = { id, kind, data: { ...data }, updatedAt: nextStamp(prev?.updatedAt) }
        set((s) => ({ records: { ...s.records, [id]: rec }, dirty: markDirty(s.dirty, id) }))
      },
      receive(remote) {
        if (!remote.length) return
        const s = get()
        const out = applyRemote(s.records, s.dirty, remote)
        if (out.records !== s.records || out.dirty.length !== s.dirty.length) set(out)
      },
      sent(stamps) {
        const done = new Set(stamps.filter(([id, at]) => get().records[id]?.updatedAt === at).map(([id]) => id))
        if (done.size) set((s) => ({ dirty: s.dirty.filter((id) => !done.has(id)) }))
      },
      claim(userId) {
        const { owner } = get()
        if (owner === userId) return
        // Records of a different account never mix with this one's.
        set(owner ? { owner: userId, records: {}, dirty: [] } : { owner: userId })
      },
    }),
    { name: 'hearth-data', version: 1 },
  ),
)

/** Live records of one kind. */
export const ofKind = <T>(records: Records, kind: string): Rec<T>[] =>
  Object.values(records).filter((r) => r.kind === kind && !r.deleted) as unknown as Rec<T>[]
