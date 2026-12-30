/* HoloLab Earth Watch service worker. Plain JS, no dependencies.
 * - App shell: precached on install, hashed assets cached cache-first, navigation network-first with offline fallback.
 * - Live data (GP cache, USGS, OpenSky proxy, ISS check): network-first; every good response is stored with an
 *   `x-hl-cached-at` header so the page can say "offline, data from <time>" truthfully. Replies served from the
 *   cache carry `x-hl-from-cache: 1`.
 * __BUILD_ID__ is replaced at build time (vite.config.ts), so each deploy gets its own shell cache. */
const BUILD = '__BUILD_ID__'
const SHELL = `hl-shell-${BUILD}`
const DATA = 'hl-data-v1'
const DATA_HOSTS = ['raw.githubusercontent.com', 'earthquake.usgs.gov', 'opensky-network.org', 'api.wheretheiss.at']
const PRECACHE = ['/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/earth/day_2k.webp', '/earth/night_2k.webp', '/earth/brc_2k.jpg', '/earth/wat_2k.webp',
  // Small tab assets (about 1.6 MB together) so Motion Lab, InSAR and the splat sample also work offline.
  '/insar/vaal.json', '/magnify/meta.json', '/magnify/input.mp4', '/magnify/magnified.mp4', '/splats/hololab-satellite.splat']
const NAV_TIMEOUT_MS = 3500

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL)
      const res = await fetch('/', { cache: 'reload' })
      if (!res.ok) throw new Error(`shell HTTP ${res.status}`)
      const html = await res.clone().text()
      await cache.put('/index.html', res)
      // Vite's hashed JS/CSS referenced from index.html.
      const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
      await cache.addAll([...new Set(assets)])
      // Big or optional files must not block install.
      await Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => undefined)))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('hl-shell-') && k !== SHELL) await caches.delete(k)
      await self.clients.claim()
    })(),
  )
})

const isData = (url) => DATA_HOSTS.includes(url.hostname) || (url.origin === self.location.origin && url.pathname.startsWith('/api/') && url.pathname !== '/api/live-token' && url.pathname !== '/api/webcams')

async function dataFirst(request) {
  const cache = await caches.open(DATA)
  try {
    const res = await fetch(request)
    if (res.ok && res.status === 200) {
      const h = new Headers(res.headers)
      h.set('x-hl-cached-at', String(Date.now()))
      const copy = new Response(await res.clone().blob(), { status: 200, statusText: res.statusText, headers: h })
      await cache.put(request.url, copy)
    }
    return res
  } catch (err) {
    const hit = await cache.match(request.url, { ignoreVary: true })
    if (!hit) throw err
    const h = new Headers(hit.headers)
    h.set('x-hl-from-cache', '1')
    return new Response(await hit.blob(), { status: 200, headers: h })
  }
}

async function navigate(request) {
  const cache = await caches.open(SHELL)
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), NAV_TIMEOUT_MS)
  try {
    const res = await fetch(request, { signal: ctrl.signal })
    clearTimeout(timer)
    if (res.ok) cache.put('/index.html', res.clone()).catch(() => undefined)
    return res
  } catch {
    clearTimeout(timer)
    return (await cache.match('/index.html', { ignoreVary: true })) ?? Response.error()
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(SHELL)
  const hit = await cache.match(request, { ignoreVary: true })
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok && res.status === 200) cache.put(request, res.clone()).catch(() => undefined)
  return res
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('range')) return
  const url = new URL(request.url)
  if (request.mode === 'navigate' && url.origin === self.location.origin) return void event.respondWith(navigate(request))
  if (isData(url)) return void event.respondWith(dataFirst(request))
  if (url.origin === self.location.origin && url.pathname !== '/api/webcams') return void event.respondWith(cacheFirst(request))
})
