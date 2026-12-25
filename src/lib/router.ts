import { useSyncExternalStore } from 'react'

export const TABS = ['today', 'inbox', 'goals', 'pages'] as const
export type Route = (typeof TABS)[number] | 'settings'

const ROUTES: readonly Route[] = [...TABS, 'settings']

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '').split(/[/?]/)[0]
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'today'
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => parseRoute(window.location.hash))
}

export const go = (route: Route) => {
  window.location.hash = '/' + route
}
