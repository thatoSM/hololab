/** Real pictures from Sentinel-2 and Landsat, via the Microsoft Planetary Computer STAC API (free, no key). */
export const STAC_SEARCH_URL = 'https://planetarycomputer.microsoft.com/api/stac/v1/search'
export const COLLECTIONS = ['sentinel-2-l2a', 'landsat-c2-l2']

/** Imaging satellites we can show pictures for: catalogue `platform` value to NORAD id. */
export const PLATFORM_NORAD: Record<string, number> = {
  'sentinel-2a': 40697,
  'sentinel-2b': 42063,
  'sentinel-2c': 60989,
  'landsat-8': 39084,
  'landsat-9': 49260,
}
export const IMAGING_NORAD = new Set(Object.values(PLATFORM_NORAD))

const DATA_URL = 'https://planetarycomputer.microsoft.com/api/data/v1/item/bbox'
/** Half the side of the cropped picture, in degrees of latitude (about 5 km). */
const HALF_DEG = 0.045
/** How each collection is turned into a natural-colour picture by the Planetary Computer tiler. */
const RENDER: Record<string, string> = {
  'sentinel-2-l2a': 'assets=visual&asset_bidx=visual%7C1%2C2%2C3&nodata=0',
  'landsat-c2-l2': 'assets=red&assets=green&assets=blue&color_formula=gamma+RGB+2.7%2C+saturation+1.5%2C+sigmoidal+RGB+15+0.55&nodata=0',
}

/** A roughly 10 km square picture centred on the place. */
export function cropUrl(collection: string, itemId: string, lat: number, lon: number): string {
  const dLon = HALF_DEG / Math.max(0.1, Math.cos((lat * Math.PI) / 180))
  const box = [lon - dLon, lat - HALF_DEG, lon + dLon, lat + HALF_DEG].map((v) => v.toFixed(4)).join(',')
  return `${DATA_URL}/${box}/512x512.png?collection=${collection}&item=${encodeURIComponent(itemId)}&${RENDER[collection]}`
}

export interface Scene {
  id: string
  platform: string
  norad: number | null
  timeMs: number
  /** Cloud cover of the whole scene (not just the clicked spot), percent. */
  cloudPct: number | null
  previewUrl: string
}

interface StacItem {
  id?: unknown
  collection?: unknown
  properties?: { datetime?: unknown; platform?: unknown; 'eo:cloud_cover'?: unknown }
}

export function parseScenes(json: unknown, lat: number, lon: number): Scene[] {
  const features = (json as { features?: unknown })?.features
  if (!Array.isArray(features)) throw new Error('Unexpected catalogue reply')
  const out: Scene[] = []
  for (const f of features as StacItem[]) {
    const platform = String(f.properties?.platform ?? '').toLowerCase()
    const timeMs = Date.parse(String(f.properties?.datetime ?? ''))
    const collection = String(f.collection ?? '')
    if (!platform || !Number.isFinite(timeMs) || typeof f.id !== 'string' || !Object.hasOwn(RENDER, collection)) continue
    const cloud = f.properties?.['eo:cloud_cover']
    out.push({ id: f.id, platform, norad: PLATFORM_NORAD[platform] ?? null, timeMs, cloudPct: typeof cloud === 'number' ? cloud : null, previewUrl: cropUrl(collection, f.id, lat, lon) })
  }
  return out
}

/** One picture per satellite pass: neighbouring tiles of the same pass are merged, keeping the least cloudy. */
export function onePerPass(scenes: Scene[]): Scene[] {
  const out: Scene[] = []
  for (const s of [...scenes].sort((a, b) => (a.cloudPct ?? 101) - (b.cloudPct ?? 101))) {
    if (!out.some((o) => o.platform === s.platform && Math.abs(o.timeMs - s.timeMs) < 5 * 60_000)) out.push(s)
  }
  return out.sort((a, b) => b.timeMs - a.timeMs)
}

/**
 * The scene taken during the pass of `norad` peaking at `timeMs`, if any.
 * A Sentinel-2 catalogue time is when the whole imaging run started, which on real data over South Africa was
 * about 25 minutes before the satellite was overhead. Landsat times are those of the scene itself.
 * One orbit is about 100 minutes, so the wider window cannot reach a second pass.
 */
export function sceneFor(scenes: Scene[], norad: number, timeMs: number): Scene | null {
  return (
    scenes.find((s) => {
      const lagMs = timeMs - s.timeMs
      return s.norad === norad && lagMs > -10 * 60_000 && lagMs < (s.platform.startsWith('sentinel') ? 45 : 10) * 60_000
    }) ?? null
  )
}

export async function searchScenes(lat: number, lon: number, fromMs: number, toMs: number, signal?: AbortSignal): Promise<Scene[]> {
  const res = await fetch(STAC_SEARCH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      collections: COLLECTIONS,
      intersects: { type: 'Point', coordinates: [lon, lat] },
      datetime: `${new Date(fromMs).toISOString()}/${new Date(toMs).toISOString()}`,
      limit: 100,
    }),
  })
  if (!res.ok) throw new Error(`Picture catalogue: HTTP ${res.status}`)
  return onePerPass(parseScenes(await res.json(), lat, lon))
}
