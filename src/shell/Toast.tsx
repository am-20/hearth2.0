import { useEffect } from 'react'
import { hideToast, useToast } from './toast'

const SHOW_FOR = 5000

/** The note after adding something, with Undo. */
export function Toast() {
  const toast = useToast((s) => s.toast)
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(hideToast, SHOW_FOR)
    return () => window.clearTimeout(t)
  }, [toast])
  return (
    <div className={`toast${toast ? ' on' : ''}`} role="status" aria-live="polite">
      {toast && (
        <>
          <span className="toast-text">{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              className="toast-undo"
              onClick={() => {
                toast.undo?.()
                hideToast()
              }}
            >
              Undo
            </button>
          )}
        </>
      )}
    </div>
  )
}
