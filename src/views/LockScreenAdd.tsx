import { useState } from 'react'

/** How to add from the lock screen: a Shortcut that opens Hearth with the words filled in. */
export function LockScreenAdd() {
  const link = `${window.location.origin}/#/add?text=`
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <section className="group">
      <h2 className="group-title">Add from the lock screen</h2>
      <ol className="steps">
        <li>In the Shortcuts app, make a new shortcut called “Add to Hearth”.</li>
        <li>Add Dictate Text, then URL Encode, then Open URLs.</li>
        <li>In Open URLs, paste the link below and put the Encoded Text right after it.</li>
        <li>Touch and hold the lock screen, tap Customize, and put the shortcut in a control at the bottom.</li>
      </ol>
      <div className="copy-row">
        <code className="copy-link">{link}</code>
        <button type="button" className="btn" onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
      <p className="hint">The shortcut opens Hearth in Safari, so sign in there once. Everything you add syncs to the app.</p>
    </section>
  )
}
