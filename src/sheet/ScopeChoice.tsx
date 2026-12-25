/** Apple's question when changing one date of a repeating event. */
export function ScopeChoice({
  verb,
  onPick,
  onCancel,
}: {
  verb: 'Save' | 'Delete'
  onPick: (scope: 'this' | 'future') => void
  onCancel: () => void
}) {
  return (
    <div className="choice-layer" role="dialog" aria-modal="true" aria-label="This is a repeating event">
      <div className="choice-backdrop" onClick={onCancel} />
      <div className="choice">
        <div className="choice-group">
          <p className="choice-title">This is a repeating event.</p>
          <button type="button" className={verb === 'Delete' ? 'danger' : ''} onClick={() => onPick('this')}>
            {verb === 'Save' ? 'Save for this event only' : 'Delete this event only'}
          </button>
          <button type="button" className={verb === 'Delete' ? 'danger' : ''} onClick={() => onPick('future')}>
            {verb === 'Save' ? 'Save for future events' : 'Delete all future events'}
          </button>
        </div>
        <div className="choice-group">
          <button type="button" className="strong" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
