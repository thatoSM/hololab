import { EARTH_RADIUS_KM, wrapLon } from '../geo'
import { formatAge } from '../freshness'

export interface Webcam {
  id: number
  title: string
  city: string
  lat: number
  lon: number
  /** When Windy last got an image from the camera (ms epoch), or null. */
  updatedAt: number | null
  /** Cameras this pin stands for (1 = just this one). */
  clusterSize: number
  /** Short-lived image URL (10 minutes on the free tier). Never stored. */
  thumbnail: string | null
  livePlayer: string | null
  dayPlayer: string | null
  page: string
}

export const CITIES = [
  { name: 'Tokyo', lat: 35.68, lon: 139.76 },
  { name: 'London', lat: 51.507, lon: -0.128 },
  { name: 'New York', lat: 40.713, lon: -74.006 },
  { name: 'Johannesburg', lat: -26.204, lon: 28.047 },
  { name: 'Cape Town', lat: -33.925, lon: 18.424 },
] as const

/** Free-tier image tokens last 10 minutes (API docs), so refetch a little sooner. */
export const REFRESH_MS = 9 * 60_000
/** A camera counts as live only if it has a live player AND sent an image this recently. */
export const LIVE_WITHIN_MS = 10 * 60_000

const https = (v: unknown): string | null => (typeof v === 'string' && v.startsWith('https://') ? v : null)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/** Accepts all three reply shapes: cluster array, `{ webcams: [...] }` list, or a single webcam. */
export function parseWebcams(body: unknown): Webcam[] {
  const b = obj(body)
  const list: unknown[] = Array.isArray(body) ? body : Array.isArray(b.webcams) ? b.webcams : b.webcamId ? [body] : []
  if (!Array.isArray(body) && !Array.isArray(b.webcams) && !b.webcamId) throw new Error('Unexpected Windy response')
  const out: Webcam[] = []
  for (const raw of list) {
    const c = obj(raw)
    const loc = obj(c.location)
    const images = obj(obj(c.images).current)
    const player = obj(c.player)
    const id = Number(c.webcamId)
    const lat = loc.latitude
    const lon = loc.longitude
    // Inactive or unlisted cameras are never shown.
    if (!Number.isInteger(id) || typeof lat !== 'number' || typeof lon !== 'number') continue
    if (typeof c.status === 'string' && c.status !== 'active') continue
    const t = typeof c.lastUpdatedOn === 'string' ? Date.parse(c.lastUpdatedOn) : NaN
    out.push({
      id,
      title: String(c.title ?? 'Webcam'),
      city: String(loc.city ?? ''),
      lat,
      lon,
      updatedAt: Number.isFinite(t) ? t : null,
      clusterSize: Math.max(1, Number(c.clusterSize) || 1),
      thumbnail: https(images.thumbnail) ?? https(images.preview) ?? https(images.icon),
      livePlayer: https(player.live),
      dayPlayer: https(player.day),
      page: https(obj(c.urls).detail) ?? `https://www.windy.com/webcams/${id}`,
    })
  }
  return out
}

export const isLive = (c: Webcam, now: number) => c.livePlayer != null && c.updatedAt != null && now - c.updatedAt <= LIVE_WITHIN_MS

export function webcamLabel(c: Webcam, now: number): string {
  if (isLive(c, now)) return 'live'
  return c.updatedAt == null ? 'last update unknown' : `last updated ${formatAge(Math.max(0, now - c.updatedAt))}`
}

export interface View {
  north: number
  east: number
  south: number
  west: number
  zoom: number
}

const D2R = Math.PI / 180

/**
 * The box Windy should be asked about, from the camera: point under the screen centre (lat/lon),
 * distance from the Earth's centre in Earth radii, vertical field of view and aspect ratio.
 * Returns null when zoomed too far out to ask (more than 22.5 degrees of latitude on screen).
 */
export function viewBox(lat: number, lon: number, dist: number, fovDeg: number, aspect: number): View | null {
  const halfSpan = (tanHalf: number) => {
    const a = Math.atan(tanHalf)
    const s = dist * Math.sin(a)
    return s >= 1 ? Math.PI / 2 : Math.asin(s) - a
  }
  const tanV = Math.tan((fovDeg * D2R) / 2)
  const latSpan = (2 * halfSpan(tanV)) / D2R
  if (!(latSpan > 0) || latSpan > 22.5) return null
  const zoom = Math.min(18, Math.floor(4 + Math.log2(22.5 / latSpan)))
  const k = 2 ** (zoom - 4)
  const lonSpan = Math.min((2 * halfSpan(tanV * aspect)) / D2R / Math.max(0.1, Math.cos(lat * D2R)), 45 / k)
  const r = (x: number) => Math.round(x * 1000) / 1000
  const north = r(Math.min(90, lat + latSpan / 2))
  const south = r(Math.max(-90, lat - latSpan / 2))
  const c = wrapLon(lon)
  // The box is clipped at the date line rather than wrapped.
  const west = r(Math.max(-180, c - lonSpan / 2))
  const east = r(Math.min(180, c + lonSpan / 2))
  return { north, east, south, west, zoom }
}

export const viewQuery = (v: View) => `north=${v.north}&east=${v.east}&south=${v.south}&west=${v.west}&zoom=${v.zoom}`

/** Camera distance limits and reset height while the layer is on (Earth radii from the centre). */
export const MIN_DIST = 1.004
export const CITY_DIST = 1.03
export const altitudeKm = (dist: number) => (dist - 1) * EARTH_RADIUS_KM

async function request(query: string, signal?: AbortSignal): Promise<Webcam[]> {
  const res = await fetch(`/api/webcams?${query}`, { signal })
  if (res.status === 503) throw new Error('Webcams are not set up on this site yet (no Windy key).')
  if (res.status === 429) throw new Error('Windy request limit reached. Try again later.')
  if (!res.ok || !res.headers.get('Content-Type')?.includes('json')) throw new Error(`Webcams unavailable (HTTP ${res.status}).`)
  return parseWebcams(await res.json())
}

export const fetchArea = (v: View, signal?: AbortSignal) => request(viewQuery(v), signal)
export const fetchOne = async (id: number, signal?: AbortSignal): Promise<Webcam | null> => (await request(`id=${id}`, signal))[0] ?? null
