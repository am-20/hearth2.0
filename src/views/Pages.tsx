import { StickyNote } from 'lucide-react'
import { ViewHead } from '../shell/Shell'

export function Pages() {
  return (
    <>
      <ViewHead title="Pages" />
      <section className="empty">
        <StickyNote size={28} strokeWidth={1.6} aria-hidden="true" />
        <h2>Pages come in a later step</h2>
        <p>Wishlist, trips, gifts, routines, books and places, as lists, boards or galleries.</p>
      </section>
    </>
  )
}
