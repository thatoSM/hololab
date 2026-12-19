import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchQuakes, type Quake } from './data/usgs'
import { fetchFlights, MIN_POLL_MS, LOW_DATA_POLL_MS, type Flight } from './data/opensky'
import { fetchGpGroup, type GpRecord } from './data/celestrak'
import { fetchPassImages, type PassIndex } from './rf/data'
import { NO_CACHE_INFO, type CacheInfo } from '../pwa/offline'
import { fetchConjunctions, type ConjFile } from './conjunction/data'
import { fetchInsar, type InsarData } from './insar/data'

export type Status = 'off' | 'loading' | 'ok' | 'error'

export interface Feed<T> {
  data: T
  fetchedAt: number | null
  status: Status
  error: string | null
  /** Last good reply came from the service worker's cache (network failed). */
  fromCache: boolean
}

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

/** Generic poller: runs `load` immediately when enabled, then every `everyMs`, pausing while the tab is hidden. */
function usePoll<T>(enabled: boolean, everyMs: number, empty: T, load: (signal: AbortSignal) => Promise<{ data: T; retryAfterMs?: number | null; cache?: CacheInfo }>): Feed<T> {
  const [feed, setFeed] = useState<Feed<T>>({ data: empty, fetchedAt: null, status: 'off', error: null, fromCache: false })
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })
  useEffect(() => {
    if (!enabled) {
      setFeed((f) => ({ ...f, status: 'off' }))
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const ctrl = new AbortController()
    let cancelled = false
    const run = async () => {
      if (document.hidden) {
        timer = setTimeout(run, 15_000)
        return
      }
      setFeed((f) => ({ ...f, status: f.fetchedAt ? f.status : 'loading' }))
      let next = everyMs
      try {
        const r = await loadRef.current(ctrl.signal)
        if (cancelled) return
        const c = r.cache ?? NO_CACHE_INFO
        // A reply replayed from the cache keeps the time it was stored, never "now".
        setFeed({ data: r.data, fetchedAt: c.fromCache && c.cachedAt ? c.cachedAt : Date.now(), status: 'ok', error: null, fromCache: c.fromCache })
      } catch (e) {
        if (cancelled) return
        const err = e as Error & { retryAfterMs?: number | null }
        next = Math.max(everyMs, err.retryAfterMs ?? 0)
        setFeed((f) => ({ ...f, status: 'error', error: err.message }))
      }
      timer = setTimeout(run, next)
    }
    run()
    return () => {
      cancelled = true
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [enabled, everyMs])
  return feed
}

const EMPTY_QUAKES: Quake[] = []
export function useQuakes(enabled: boolean, lowData = false) {
  return usePoll(enabled, lowData ? 15 * 60_000 : 5 * 60_000, EMPTY_QUAKES, async (signal) => {
    const r = await fetchQuakes(signal)
    return { data: r.quakes, cache: r.cache }
  })
}

const EMPTY_FLIGHTS: Flight[] = []
export function useFlights(enabled: boolean, lowData: boolean) {
  const feed = usePoll(enabled, lowData ? LOW_DATA_POLL_MS : MIN_POLL_MS, EMPTY_FLIGHTS, async (signal) => {
    const r = await fetchFlights(undefined, signal)
    if (!r.ok) throw Object.assign(new Error(r.message), { retryAfterMs: r.retryAfterMs })
    return { data: r.flights, cache: r.cache }
  })
  return feed
}

const EMPTY_RECORDS: GpRecord[] = []
/** Element sets for one group. Propagation happens in the worker; the main thread only keeps the records. */
export function useSatGroup(id: string, enabled: boolean, lowData: boolean) {
  const feed = usePoll(enabled, lowData ? 60 * 60_000 : 30 * 60_000, EMPTY_RECORDS, async (signal) => {
    const { records, fetchedAt, cache } = await fetchGpGroup(id, signal)
    return { data: Object.assign(records, { cacheTime: fetchedAt }), cache }
  })
  // The age that matters is when the cache job fetched from CelesTrak, not when we read it.
  const cacheTime = useMemo(() => (feed.data as GpRecord[] & { cacheTime?: number }).cacheTime ?? null, [feed.data])
  return { ...feed, cacheTime }
}

const NO_CONJ: ConjFile | null = null
export function useConjunctions(enabled: boolean) {
  return usePoll<ConjFile | null>(enabled, 30 * 60_000, NO_CONJ, async (signal) => {
    let cache: CacheInfo | undefined
    const data = await fetchConjunctions(signal, (c) => (cache = c))
    return { data, cache }
  })
}

const NO_PASSES: PassIndex | null = null
export function usePassImages(enabled: boolean) {
  return usePoll<PassIndex | null>(enabled, 10 * 60_000, NO_PASSES, async (signal) => {
    let cache: CacheInfo | undefined
    const data = await fetchPassImages(signal, (c) => (cache = c))
    return { data, cache }
  })
}

const NO_INSAR: InsarData | null = null
/** Static, historical file shipped with the app; re-checked rarely. Falls back to the stored copy offline. */
export function useInsar(enabled: boolean) {
  return usePoll<InsarData | null>(enabled, 6 * 3600_000, NO_INSAR, async (signal) => ({ data: await fetchInsar(signal) }))
}
