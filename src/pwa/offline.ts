/** Helpers for the offline badge. The service worker (public/sw.js) stamps cached replies with these headers. */
export interface CacheInfo {
  /** True when the service worker answered from its cache because the network failed. */
  fromCache: boolean
  /** When the service worker stored that reply (ms epoch), or null. */
  cachedAt: number | null
}

export const NO_CACHE_INFO: CacheInfo = { fromCache: false, cachedAt: null }

export function cacheInfo(res: { headers: { get(name: string): string | null } }): CacheInfo {
  const fromCache = res.headers.get('x-hl-from-cache') === '1'
  const at = Number(res.headers.get('x-hl-cached-at'))
  return { fromCache, cachedAt: Number.isFinite(at) && at > 0 ? at : null }
}

function formatWhen(ms: number, now: number): string {
  const d = new Date(ms)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return new Date(now).toDateString() === d.toDateString() ? time : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`
}

/**
 * Text for the badge, or null when nothing needs saying.
 * `times` are data times of the feeds that hold data (the oldest is shown, so the badge never overstates freshness).
 */
export function offlineBadge(online: boolean, anyFromCache: boolean, times: (number | null)[], now: number): string | null {
  if (online && !anyFromCache) return null
  const known = times.filter((t): t is number => t != null && t > 0)
  const lead = online ? 'feed unreachable, using cache' : 'offline'
  if (known.length === 0) return `${lead}, no cached data yet`
  return `${lead}, data from ${formatWhen(Math.min(...known), now)}`
}
