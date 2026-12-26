import type { Repeat } from '../cal/repeat'
import type { SphereChoice } from './spheres'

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

/** A to-do, like an Apple reminder. */
export interface Task {
  title: string
  done: boolean
  doneAt?: number
  /** Where it lives. A task without a date shows in the Inbox. */
  list: string
  createdAt: number
  notes?: string
  url?: string
  /** Due date, "YYYY-MM-DD". */
  date?: string
  /** Due time, "HH:mm". */
  time?: string
  repeat?: Repeat
  /** Marked important with ! */
  flagged?: boolean
  /** Sphere of life picked by hand; without it, one is chosen from the title. */
  sphere?: SphereChoice
}

/** A list of tasks that aren't for a particular day, like groceries. Tasks point to it by id. */
export interface TaskList {
  name: string
  createdAt: number
}

/** An event, like in Apple Calendar. Times are local, "HH:mm". */
export interface CalEvent {
  title: string
  allDay: boolean
  start: string
  startTime?: string
  end: string
  endTime?: string
  location?: string
  notes?: string
  url?: string
  /** Minutes of travel before the event. */
  travel?: number
  repeat?: Repeat
  /** Changes to single dates of a repeating event, by the date it would have been on. */
  exceptions?: Record<string, EventException>
  /** The calendar it came from in Apple Calendar (later: its Area). */
  calendar?: string
  /** Its id in the calendar file it was imported from, so importing twice adds nothing twice. */
  icsUid?: string
  /** Sphere of life picked by hand; without it, one is chosen from the calendar or title. Same for every date. */
  sphere?: SphereChoice
  createdAt: number
}

export type EventFields = Omit<CalEvent, 'repeat' | 'exceptions' | 'createdAt' | 'calendar' | 'icsUid' | 'sphere'>

export interface EventException extends Partial<EventFields> {
  deleted?: boolean
}
