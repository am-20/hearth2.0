import { Target } from 'lucide-react'
import { ViewHead } from '../shell/Shell'

export function Goals() {
  return (
    <>
      <ViewHead title="Goals" />
      <section className="empty">
        <Target size={28} strokeWidth={1.6} aria-hidden="true" />
        <h2>Goals come in a later step</h2>
        <p>Cards with the next step and its deadline, sorted by deadline. Your Goals 2027 page comes over then.</p>
      </section>
    </>
  )
}
