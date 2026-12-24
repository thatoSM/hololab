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
  properties?: { datetime?: unknown; platform?: unknown; 'eo:cloud_cover'?: unknown }
  assets?: { rendered_preview?: { href?: unknown } }
}

export function parseScenes(json: unknown): Scene[] {
  const features = (json as { features?: unknown })?.features
  if (!Array.isArray(features)) throw new Error('Unexpected catalogue reply')
  const out: Scene[] = []
  for (const f of features as StacItem[]) {
    const platform = String(f.properties?.platform ?? '').toLowerCase()
    const timeMs = Date.parse(String(f.properties?.datetime ?? ''))
    const href = f.assets?.rendered_preview?.href
    if (!platform || !Number.isFinite(timeMs) || typeof href !== 'string' || !href.startsWith('https://')) continue
    const cloud = f.properties?.['eo:cloud_cover']
    out.push({ id: String(f.id), platform, norad: PLATFORM_NORAD[platform] ?? null, timeMs, cloudPct: typeof cloud === 'number' ? cloud : null, previewUrl: href })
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

/** The scene taken during the pass of `norad` peaking at `timeMs`, if any. */
export function sceneFor(scenes: Scene[], norad: number, timeMs: number): Scene | null {
  return scenes.find((s) => s.norad === norad && Math.abs(s.timeMs - timeMs) < 10 * 60_000) ?? null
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
  return onePerPass(parseScenes(await res.json()))
}
