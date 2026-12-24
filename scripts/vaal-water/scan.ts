/**
 * Feasibility check for docs/vaal-water: how wide is each river stretch, and on how many dates since 2018 was it
 * cloud-free in Sentinel-2? Computes no water-quality value.
 *
 * Water mask: ESA WorldCover 10 m 2021 v200 (CC BY 4.0). Scenes: Sentinel-2 L2A COGs, tile 35JNL, from the public
 * sentinel-cogs bucket (contains modified Copernicus Sentinel data). Only small windows are read over HTTP.
 *
 *   npx tsx scripts/vaal-water/scan.ts [outFile]
 * Behind a proxy set NODE_USE_ENV_PROXY=1.
 */
import { writeFileSync } from 'node:fs'
import { fromUrl } from 'geotiff'

const BUCKET = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com'
const TILE = 'sentinel-s2-l2a-cogs/35/J/NL'
const WORLDCOVER =
  'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_S27E027_Map.tif'
const FIRST_YEAR = 2018
const LAST_YEAR = 2026
const WATER = 80
/** Scene classes that hide the ground: nodata, saturated, cloud shadow, cloud medium, cloud high, cirrus. */
const BLOCKED = new Set([0, 1, 3, 8, 9, 10])
const CLEAR_SHARE = 0.8

const STRETCHES = {
  lowerRietspruit: { west: 27.7, east: 27.76, south: -26.728, north: -26.65 },
  lochVaal: { west: 27.69, east: 27.722, south: -26.757, north: -26.736 },
  barrage: { west: 27.683, east: 27.737, south: -26.772, north: -26.756 },
  upstreamLethabo: { west: 27.98, east: 28.012, south: -26.75, north: -26.71 },
}
type Name = keyof typeof STRETCHES

interface Stretch {
  waterPixels: number
  medianWidthM: number | null
  /** Water pixel centres in UTM 35S metres. */
  points: [number, number][]
}

/** WGS84 lon/lat to UTM zone 35 south (series expansion, sub-metre inside the zone). */
function utm35s(lon: number, lat: number): [number, number] {
  const a = 6378137
  const e2 = 0.00669437999
  const ep2 = e2 / (1 - e2)
  const phi = (lat * Math.PI) / 180
  const dl = ((lon - 27) * Math.PI) / 180
  const n = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2)
  const t = Math.tan(phi) ** 2
  const c = ep2 * Math.cos(phi) ** 2
  const A = dl * Math.cos(phi)
  const m =
    a *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * phi) +
      ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi))
  const x = 500000 + 0.9996 * n * (A + ((1 - t + c) * A ** 3) / 6 + ((5 - 18 * t + t ** 2 + 72 * c - 58 * ep2) * A ** 5) / 120)
  const y =
    10000000 +
    0.9996 *
      (m + n * Math.tan(phi) * (A ** 2 / 2 + ((5 - t + 9 * c + 4 * c ** 2) * A ** 4) / 24 + ((61 - 58 * t + t ** 2 + 600 * c - 330 * ep2) * A ** 6) / 720))
  return [x, y]
}

async function retry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn()
    } catch (err) {
      if (i >= tries) throw err
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i))
    }
  }
}

async function readStretches(): Promise<Record<Name, Stretch>> {
  const img = await (await fromUrl(WORLDCOVER)).getImage()
  const [west, , , north] = img.getBoundingBox()
  const res = img.getResolution()[0]!
  const out = {} as Record<Name, Stretch>
  for (const [name, box] of Object.entries(STRETCHES) as [Name, (typeof STRETCHES)[Name]][]) {
    const x0 = Math.round((box.west - west) / res)
    const y0 = Math.round((north - box.north) / res)
    const x1 = Math.round((box.east - west) / res)
    const y1 = Math.round((north - box.south) / res)
    // Read a margin so widths at the box edge are not cut short.
    const pad = 60
    const w = x1 - x0 + 2 * pad
    const h = y1 - y0 + 2 * pad
    const [band] = (await img.readRasters({ window: [x0 - pad, y0 - pad, x1 + pad, y1 + pad] })) as unknown as [Uint8Array]
    const water = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && band[y * w + x] === WATER

    // Distance (in pixels) from each water pixel to the nearest bank.
    const dist = new Float32Array(w * h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!water(x, y)) continue
        let best = pad
        for (let r = 1; r < best; r++) {
          for (let k = -r; k <= r; k++) {
            for (const [dx, dy] of [[k, -r], [k, r], [-r, k], [r, k]] as const) {
              if (!water(x + dx, y + dy)) best = Math.min(best, Math.hypot(dx, dy))
            }
          }
        }
        dist[y * w + x] = best
      }
    }

    const points: [number, number][] = []
    const ridge: number[] = []
    for (let y = pad; y < h - pad; y++) {
      for (let x = pad; x < w - pad; x++) {
        if (!water(x, y)) continue
        const lon = west + (x0 - pad + x + 0.5) * res
        const lat = north - (y0 - pad + y + 0.5) * res
        points.push(utm35s(lon, lat))
        // Centre-line pixels: no neighbour is further from the bank.
        const d = dist[y * w + x]!
        let isRidge = true
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dist[(y + dy) * w + x + dx]! > d) isRidge = false
        if (isRidge) ridge.push(d)
      }
    }
    ridge.sort((p, q) => p - q)
    const median = ridge[Math.floor(ridge.length / 2)]
    // A pixel is about 9.3 m east-west and 9.2 m north-south here.
    out[name] = { waterPixels: points.length, medianWidthM: median === undefined ? null : Math.round((2 * median - 1) * 9.25), points }
  }
  return out
}

async function listScenes(): Promise<{ date: string; prefix: string }[]> {
  const scenes: { date: string; prefix: string }[] = []
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    for (let month = 1; month <= 12; month++) {
      const url = `${BUCKET}/?list-type=2&delimiter=/&prefix=${TILE}/${year}/${month}/`
      const xml = await retry(async () => (await fetch(url)).text())
      if (xml.includes('<IsTruncated>true')) throw new Error(`Truncated listing: ${url}`)
      for (const m of xml.matchAll(/<Prefix>([^<]*_(\d{8})_\d+_L2A\/)<\/Prefix>/g)) {
        const d = m[2]!
        scenes.push({ date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, prefix: m[1]! })
      }
    }
  }
  return scenes
}

/** Share of each stretch's water pixels that the scene classification does not flag as hidden. */
async function clearShares(prefix: string, stretches: Record<Name, Stretch>): Promise<Partial<Record<Name, number>>> {
  const img = await (await fromUrl(`${BUCKET}/${prefix}SCL.tif`)).getImage()
  const [left, , , top] = img.getBoundingBox()
  const res = img.getResolution()[0]!
  const out: Partial<Record<Name, number>> = {}
  for (const [name, s] of Object.entries(stretches) as [Name, Stretch][]) {
    if (s.points.length === 0) continue
    const cells = s.points.map(([x, y]) => [Math.floor((x - left) / res), Math.floor((top - y) / res)] as const)
    const xs = cells.map((c) => c[0])
    const ys = cells.map((c) => c[1])
    const win: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1]
    const [scl] = (await img.readRasters({ window: win })) as unknown as [Uint8Array]
    const w = win[2] - win[0]
    const clear = cells.filter(([cx, cy]) => !BLOCKED.has(scl[(cy - win[1]) * w + (cx - win[0])]!)).length
    out[name] = clear / cells.length
  }
  return out
}

const stretches = await readStretches()
const scenes = await listScenes()
console.log(`${scenes.length} scenes listed`)
const names = (Object.keys(stretches) as Name[]).filter((n) => stretches[n].points.length > 0)
const seen = new Map<string, Set<Name>>()
const dates = new Set<string>()
const failed: string[] = []
let next = 0
await Promise.all(
  Array.from({ length: 12 }, async () => {
    while (next < scenes.length) {
      const scene = scenes[next++]!
      try {
        const shares = await retry(() => clearShares(scene.prefix, stretches))
        dates.add(scene.date)
        const set = seen.get(scene.date) ?? new Set<Name>()
        for (const n of names) if ((shares[n] ?? 0) >= CLEAR_SHARE) set.add(n)
        seen.set(scene.date, set)
      } catch {
        failed.push(scene.prefix)
      }
      if (next % 200 === 0) console.log(`${next}/${scenes.length}`)
    }
  }),
)

const result = {
  scenes: scenes.length,
  failedScenes: failed.length,
  stretches: Object.fromEntries(
    (Object.keys(stretches) as Name[]).map((n) => {
      const years: Record<string, { clearDates: number; fewestInAQuarter: number; acquisitionDates: number }> = {}
      for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
        const all = [...dates].filter((d) => d.startsWith(`${year}-`))
        const clear = all.filter((d) => seen.get(d)!.has(n))
        const quarters = [0, 0, 0, 0]
        for (const d of clear) quarters[Math.floor((Number(d.slice(5, 7)) - 1) / 3)]!++
        years[year] = { clearDates: clear.length, fewestInAQuarter: Math.min(...quarters), acquisitionDates: all.length }
      }
      const { waterPixels, medianWidthM } = stretches[n]
      return [n, { waterPixels, medianWidthM, years }]
    }),
  ),
}
writeFileSync(process.argv[2] ?? 'docs/vaal-water/scan.json', `${JSON.stringify(result, null, 2)}\n`)
console.log(JSON.stringify(result))
