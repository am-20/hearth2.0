import type { Rec } from './types'

export type Records = Record<string, Rec>

/**
 * Folds records from the server into the ones on this device.
 * The newer edit of each record wins. A local edit that hasn't been sent yet and is
 * newer than the server's copy stays, and is sent on the next push.
 */
export function applyRemote(
  local: Records,
  dirty: readonly string[],
  remote: readonly Rec[],
): { records: Records; dirty: string[] } {
  const records = { ...local }
  const pending = new Set(dirty)
  for (const r of remote) {
    const mine = records[r.id]
    if (mine && mine.updatedAt > r.updatedAt) continue
    records[r.id] = r
    pending.delete(r.id)
  }
  return { records, dirty: [...pending] }
}

/** The time stamp for a new edit: now, but always after the record's previous edit. */
export const nextStamp = (previous: number | undefined, now = Date.now()) =>
  previous !== undefined && previous >= now ? previous + 1 : now
