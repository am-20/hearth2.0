import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Logo } from '../components/Logo'
import { startSync, stopSync } from '../data/sync'
import { supabase } from '../lib/supabase'

type Phase = 'loading' | 'signedOut' | 'recovery' | 'ready'

/** The account signed in on this device, read straight from Supabase's saved session. */
function storedUserId(): string | null {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!/^sb-.+-auth-token$/.test(key)) continue
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
      const id = saved?.user?.id ?? saved?.currentSession?.user?.id
      if (typeof id === 'string') return id
    }
  } catch {
    // Storage unavailable: fall through to the sign-in screen.
  }
  return null
}

const arrivingFromResetLink = () => /type=recovery/.test(window.location.hash)

function firstPhase(): Phase {
  if (!supabase) return 'ready'
  if (arrivingFromResetLink()) return 'loading'
  return storedUserId() ? 'ready' : 'signedOut'
}

/**
 * Signed in on this device: the app opens at once with the copy saved here and syncs
 * in the background. Hearth never waits for Supabase to answer before showing anything.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>(firstPhase)

  useEffect(() => {
    if (!supabase) return
    const known = storedUserId()
    if (known && !arrivingFromResetLink()) startSync(known)

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Defer work out of the auth callback, as Supabase recommends.
      window.setTimeout(() => {
        if (event === 'PASSWORD_RECOVERY') {
          setPhase('recovery')
          return
        }
        if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) {
          stopSync()
          setPhase('signedOut')
          return
        }
        if (session && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
          startSync(session.user.id)
          setPhase((p) => (p === 'recovery' ? p : 'ready'))
        }
      }, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (phase === 'ready') return <>{children}</>
  if (phase === 'signedOut') return <SignIn />
  if (phase === 'recovery') return <NewPassword onDone={() => setPhase('ready')} />
  return (
    <div className="auth-screen" aria-busy="true">
      <Brand />
    </div>
  )
}

function Brand() {
  return (
    <div className="auth-brand">
      <Logo size={56} />
      <span>Hearth</span>
    </div>
  )
}

function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    setNotice(null)
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (err) {
      setError(
        /invalid login/i.test(err.message)
          ? 'That email and password do not match.'
          : /fetch|network/i.test(err.message)
            ? 'No connection. Check your internet and try again.'
            : err.message,
      )
    }
  }

  const forgot = async () => {
    if (!supabase) return
    if (!email.trim()) {
      setError('Type your email first, then tap “Forgot password?” again.')
      return
    }
    setBusy(true)
    setError(null)
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + window.location.pathname,
    })
    setBusy(false)
    if (err) setError(err.message)
    else setNotice('If that address has an account, a reset link is on its way.')
  }

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={submit}>
        <Brand />
        <p className="auth-lede">Sign in with your Hearth account.</p>
        <label className="field">
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        {notice && <p className="auth-notice">{notice}</p>}
        <button type="submit" className="btn primary wide" disabled={busy}>
          {busy ? 'One moment…' : 'Sign in'}
        </button>
        <button type="button" className="link-btn" onClick={forgot} disabled={busy}>
          Forgot password?
        </button>
      </form>
    </div>
  )
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    if (password.length < 8) {
      setError('Use at least 8 characters.')
      return
    }
    setBusy(true)
    const { data, error: err } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (err) {
      setError(err.message)
      return
    }
    window.location.hash = '/today'
    if (data.user) startSync(data.user.id)
    onDone()
  }

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={submit}>
        <Brand />
        <p className="auth-lede">Choose a new password.</p>
        <label className="field">
          <span>New password</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn primary wide" disabled={busy}>
          {busy ? 'Saving…' : 'Save and continue'}
        </button>
      </form>
    </div>
  )
}
