import { cacheInfo, type CacheInfo } from '../../pwa/offline'
import { STALE_AFTER, type Freshness } from '../freshness'

/**
 * OpenSky Network REST API, anonymous access (free). Per OpenSky's docs as I know them (could not
 * re-verify from this build environment, see README): anonymous users get a small daily credit
 * budget, bounding-box queries cost 1 to 4 credits by area, data resolution is 10 s, and HTTP 429
 * carries X-Rate-Limit-Retry-After-Seconds. We therefore poll slowly and honour 429.
 */
export const OPENSKY_URL = 'https://opensky-network.org/api/states/all'
/** Same-origin cached proxy (functions/api/opensky.js on Cloudflare Pages). Falls back to direct access in dev. */
export const OPENSKY_PROXY = '/api/opensky'

/** Southern Africa default bounding box. */
export const SA_BBOX = { lamin: -36, lomin: 10, lamax: -15, lomax: 40 }

export const MIN_POLL_MS = 5 * 60_000
export const LOW_DATA_POLL_MS = 10 * 60_000

export interface Flight {
  /** Transponder address, used only as a React/array key. Never shown, never stored, no history kept. */
  key: string
  callsign: string
  country: string
  lat: number
  lon: number
  altM: number | null
  speedMs: number | null
  trackDeg: number | null
  vrMs: number | null
  onGround: boolean
  /** Unix ms of the last position report. */
  posTimeMs: number
}

export function parseOpenSky(json: unknown): { flights: Flight[]; time: number | null } {
  const j = json as { time?: number; states?: unknown[][] | null }
  if (!j || typeof j !== 'object') throw new Error('Unexpected OpenSky response')
  const flights: Flight[] = []
  for (const s of j.states ?? []) {
    const lon = s[5] as number | null
    const lat = s[6] as number | null
    const posTime = (s[3] as number | null) ?? (s[4] as number | null)
    if (lon == null || lat == null || posTime == null) continue
    flights.push({
      key: String(s[0]),
      callsign: String(s[1] ?? '').trim() || 'n/a',
      country: String(s[2] ?? ''),
      lon,
      lat,
      altM: ((s[13] as number | null) ?? (s[7] as number | null)) ?? null,
      speedMs: (s[9] as number | null) ?? null,
      trackDeg: (s[10] as number | null) ?? null,
      vrMs: (s[11] as number | null) ?? null,
      onGround: Boolean(s[8]),
      posTimeMs: posTime * 1000,
    })
  }
  return { flights, time: j.time ? j.time * 1000 : null }
}

/** Dead-reckon a flight forward along its track by the age of the last report. Flat-earth, short range. */
export function deadReckon(f: Flight, nowMs: number): { lat: number; lon: number; ageS: number } {
  const ageS = Math.max(0, (nowMs - f.posTimeMs) / 1000)
  if (f.onGround || f.speedMs == null || f.trackDeg == null || ageS > 120) return { lat: f.lat, lon: f.lon, ageS }
  const d = f.speedMs * ageS
  const t = (f.trackDeg * Math.PI) / 180
  const dLat = (d * Math.cos(t)) / 111_320
  const dLon = (d * Math.sin(t)) / (111_320 * Math.max(0.05, Math.cos((f.lat * Math.PI) / 180)))
  return { lat: f.lat + dLat, lon: f.lon + dLon, ageS }
}

/** Estimated position error: ADS-B fix noise plus 10% of the dead-reckoned distance (assumed manoeuvre allowance). */
export function flightErrorKm(f: Flight, nowMs: number): number {
  const ageS = Math.max(0, (nowMs - f.posTimeMs) / 1000)
  const v = f.speedMs ?? 250
  return 0.05 + (v * ageS * 0.1) / 1000
}

export function flightFreshness(f: Flight, nowMs: number): Freshness {
  return {
    source: 'OpenSky Network (crowd-sourced ADS-B)',
    dataTime: f.posTimeMs,
    estErrorKm: flightErrorKm(f, nowMs),
    errorBasis: '50 m ADS-B fix allowance (assumption) + 10% of distance flown since the last report (assumption).',
    stale: nowMs - f.posTimeMs > STALE_AFTER.flights,
  }
}

export type OpenSkyResult =
  | { ok: true; flights: Flight[]; time: number | null; creditsLeft: number | null; cache: CacheInfo }
  | { ok: false; retryAfterMs: number | null; message: string }

export async function fetchFlights(bbox = SA_BBOX, signal?: AbortSignal): Promise<OpenSkyResult> {
  const q = new URLSearchParams(Object.entries(bbox).map(([k, v]) => [k, String(v)]))
  try {
    // The proxy serves only the default bbox, so use it only for that.
    const isDefault = bbox === SA_BBOX
    let res = isDefault ? await fetch(OPENSKY_PROXY, { signal }).catch(() => null) : null
    const ct = res?.headers.get('content-type') ?? ''
    if (!res || res.status === 404 || !ct.includes('json')) res = await fetch(`${OPENSKY_URL}?${q}`, { signal })
    if (res.status === 429) {
      const ra = Number(res.headers.get('X-Rate-Limit-Retry-After-Seconds'))
      return { ok: false, retryAfterMs: Number.isFinite(ra) && ra > 0 ? ra * 1000 : 3600_000, message: 'OpenSky rate limit reached' }
    }
    if (!res.ok) return { ok: false, retryAfterMs: null, message: `OpenSky HTTP ${res.status}` }
    const left = Number(res.headers.get('X-Rate-Limit-Remaining'))
    const parsed = parseOpenSky(await res.json())
    return { ok: true, ...parsed, creditsLeft: Number.isFinite(left) && res.headers.has('X-Rate-Limit-Remaining') ? left : null, cache: cacheInfo(res) }
  } catch (e) {
    return { ok: false, retryAfterMs: null, message: e instanceof Error ? e.message : 'OpenSky request failed' }
  }
}
