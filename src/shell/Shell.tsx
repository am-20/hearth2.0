import { CalendarDays, Inbox, Plus, Settings, StickyNote, Target, type LucideIcon } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Logo } from '../components/Logo'
import { listOf } from '../data/lists'
import { ofKind, useData } from '../data/store'
import type { Task } from '../data/types'
import { go, TABS, useRoute, type Route } from '../lib/router'
import { ItemSheet } from '../sheet/ItemSheet'
import { AddSheet } from './AddSheet'
import { useSheet } from '../sheet/sheetState'
import { openAdd, useAddSheet } from './addSheet'
import { TaskMenu } from './TaskMenu'
import { useTaskMenu } from './taskMenu'
import { Toast } from './Toast'
import { SyncDot } from './SyncDot'

// By key position (e.code), so they work with the Russian layout too.

const KEYS: Record<string, Route> = { KeyT: 'today', KeyI: 'inbox', KeyG: 'goals', KeyP: 'pages' }

const TAB: Record<(typeof TABS)[number], { label: string; icon: LucideIcon }> = {
  today: { label: 'Today', icon: CalendarDays },
  inbox: { label: 'Inbox', icon: Inbox },
  goals: { label: 'Goals', icon: Target },
  pages: { label: 'Pages', icon: StickyNote },
}

function useInboxCount() {
  return useData((s) => ofKind<Task>(s.records, 'task').filter((t) => !t.data.date && !t.data.done && listOf(s.records, t.data) === 'inbox').length)
}

function TabLink({ name, route, count }: { name: (typeof TABS)[number]; route: Route; count?: number }) {
  const { label, icon: Icon } = TAB[name]
  const here = route === name
  return (
    <a href={`#/${name}`} className={`tab${here ? ' here' : ''}`} aria-current={here ? 'page' : undefined} title={`${label} (${name[0].toUpperCase()})`}>
      <span className="tab-icon">
        <Icon size={22} strokeWidth={here ? 2.2 : 1.8} aria-hidden="true" />
        {count ? <span className="badge">{count > 99 ? '99+' : count}</span> : null}
      </span>
      <span className="tab-label">{label}</span>
    </a>
  )
}

/** Bottom tabs on a phone, a sidebar on a computer, and the Add sheet on both. */
export function Shell({ children }: { children: ReactNode }) {
  const route = useRoute()
  const inbox = useInboxCount()
  const counts: Partial<Record<Route, number>> = { inbox }

  // Keyboard on a computer: N adds; T, I, G, P go to a section.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const el = e.target as HTMLElement | null
      if (el?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (useAddSheet.getState().open || useSheet.getState().target || useTaskMenu.getState().id) return
      if (e.code === 'KeyN') {
        e.preventDefault()
        openAdd()
      } else if (KEYS[e.code]) go(KEYS[e.code])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="side-brand">
          <Logo size={26} />
          <span>Hearth</span>
        </div>
        <button type="button" className="btn primary side-add" onClick={openAdd} title="Add (N)">
          <Plus size={18} aria-hidden="true" /> Add
        </button>
        <nav className="side-nav" aria-label="Sections">
          {TABS.map((t) => (
            <TabLink key={t} name={t} route={route} count={counts[t]} />
          ))}
        </nav>
        <a href="#/settings" className={`tab side-settings${route === 'settings' ? ' here' : ''}`}>
          <span className="tab-icon">
            <Settings size={20} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="tab-label">Settings</span>
          <SyncDot />
        </a>
      </aside>

      <main className={`main${route === 'today' ? ' main-cal' : ''}`} key={route}>
        {children}
      </main>

      <nav className="tabbar" aria-label="Sections">
        <TabLink name="today" route={route} />
        <TabLink name="inbox" route={route} count={inbox} />
        <button
          type="button"
          className="tab-add"
          onClick={openAdd}
          aria-label="Add"
        >
          <Plus size={26} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <TabLink name="goals" route={route} />
        <TabLink name="pages" route={route} />
      </nav>

      <AddSheet />
      <ItemSheet />
      <TaskMenu />
      <Toast />
    </div>
  )
}

/** The big title at the top of each section, with Settings on the right on a phone. */
export function ViewHead({ eyebrow, title, settings = true }: { eyebrow?: string; title: string; settings?: boolean }) {
  return (
    <header className="view-head">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
      </div>
      {settings && (
        <button type="button" className="icon-btn head-settings" onClick={() => go('settings')} aria-label="Settings">
          <Settings size={21} strokeWidth={1.8} aria-hidden="true" />
          <SyncDot />
        </button>
      )}
    </header>
  )
}
