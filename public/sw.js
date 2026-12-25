/*
 * Hearth service worker. Its job is that the app always opens, even when the
 * network, Cloudflare or Supabase is having a bad moment.
 *
 * - Pages: try the network for up to 3 seconds. A good answer is used and saved.
 *   An error page, no answer, or no connection: the saved copy opens instead.
 *   Error pages are never saved.
 * - Built files (hashed names, they never change) and fonts: saved copy first.
 * - Other sites (the Supabase API) are left alone.
 * - Every build gets its own cache; older ones are removed once it takes over.
 */
const CACHE = 'hearth-__BUILD__'
const PAGE = './index.html'
const PAGE_TIMEOUT = 3000

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([PAGE, './manifest.webmanifest', './favicon.svg', './icons/icon-192.png']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// The page sends the files it loaded before this worker was in charge, so the very first
// visit also opens offline afterwards.
self.addEventListener('message', (event) => {
  const { type, urls } = event.data || {}
  if (type !== 'cache-urls' || !Array.isArray(urls)) return
  const mine = urls.filter((u) => {
    try {
      return new URL(u).origin === self.location.origin
    } catch {
      return false
    }
  })
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(mine.map((u) => cache.match(u, { ignoreVary: true }).then((hit) => hit || cache.add(u).catch(() => undefined)))),
    ),
  )
})

const good = (response) => response && response.ok && response.type === 'basic'

async function openPage(event) {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(PAGE, { ignoreSearch: true })
  const network = fetch(event.request).then((response) => {
    if (good(response)) cache.put(PAGE, response.clone())
    return response
  })
  if (!saved) return network
  event.waitUntil(network.catch(() => undefined))
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), PAGE_TIMEOUT))
  try {
    const response = await Promise.race([network, timeout])
    return good(response) ? response : saved
  } catch {
    return saved
  }
}

async function savedFirst(request) {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(request, { ignoreVary: true })
  if (saved) return saved
  const response = await fetch(request)
  if (good(response)) cache.put(request, response.clone())
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === 'navigate') event.respondWith(openPage(event))
  else event.respondWith(savedFirst(request))
})
