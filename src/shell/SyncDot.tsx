import { useSync } from '../data/sync'

/** A small dot that only shows when syncing needs attention. */
export function SyncDot() {
  const status = useSync((s) => s.status)
  if (status !== 'setup' && status !== 'error') return null
  return <span className="sync-dot" title="Sync needs attention" />
}
