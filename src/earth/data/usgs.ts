import { cacheInfo } from '../../pwa/offline'
import { STALE_AFTER, type Freshness } from '../freshness'

/** USGS "M2.5+ past day" summary feed. Free, no key, CORS enabled, updated about every minute. */
export const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson'

export interface Quake {
  id: string
  mag: number
  place: string
  timeMs: number
  lat: number
  lon: number
  depthKm: number
  url: string
}

interface Feature {
  id: string
  properties: { mag: number | null; place: string | null; time: number; url?: string }
  geometry: { coordinates: [number, number, number] }
}

export function parseUsgs(json: unknown): { quakes: Quake[]; generated: number | null } {
  const j = json as { features?: Feature[]; metadata?: { generated?: number } }
  if (!j || !Array.isArray(j.features)) throw new Error('Unexpected USGS response')
  const quakes: Quake[] = []
  for (const f of j.features) {
    const c = f.geometry?.coordinates
    if (!c || f.properties?.mag == null) continue
    quakes.push({
      id: f.id,
      mag: f.properties.mag,
      place: f.properties.place ?? 'Unknown location',
      timeMs: f.properties.time,
      lon: c[0],
      lat: c[1],
      depthKm: c[2] ?? 0,
      url: f.properties.url ?? '',
    })
  }
  return { quakes, generated: j.metadata?.generated ?? null }
}

export function quakeFreshness(fetchedAt: number | null, now: number): Freshness {
  return {
    source: 'USGS earthquake feed (M2.5+, past 24 h)',
    dataTime: fetchedAt,
    estErrorKm: 5,
    errorBasis: 'Nominal epicentre uncertainty for M2.5+ events; the summary feed does not publish per-event error. Assumption, not measured here.',
    stale: fetchedAt == null || now - fetchedAt > STALE_AFTER.quakes,
  }
}

export async function fetchQuakes(signal?: AbortSignal) {
  const res = await fetch(USGS_URL, { signal })
  if (!res.ok) throw new Error(`USGS HTTP ${res.status}`)
  return { ...parseUsgs(await res.json()), cache: cacheInfo(res) }
}
