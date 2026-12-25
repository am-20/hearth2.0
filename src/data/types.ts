/**
 * Everything Hearth keeps is a record: a small JSON object with an id and a kind.
 * Each record syncs on its own, so editing one thing never rewrites anything else.
 */
export interface Rec<T = Record<string, unknown>> {
  id: string
  kind: string
  data: T
  /** Time of the last edit on any device, in ms. Newer edits win. */
  updatedAt: number
  /** Deleted records stay as an empty marker so the deletion reaches every device. */
  deleted?: boolean
}

/** A to-do. Dates, repeats and alerts arrive with the calendar. */
export interface Task {
  title: string
  done: boolean
  doneAt?: number
  /** Where it lives; "inbox" until it's sorted. */
  list: string
  createdAt: number
}
