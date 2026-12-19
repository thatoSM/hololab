/**
 * Builds the InSAR layer file from one COMET LiCSAR interferogram. Reads only a window of two GeoTIFFs over HTTP
 * range requests (about 30 MB of transfer, nothing stored), then writes one small JSON.
 *
 *   npx tsx scripts/fetch-insar.ts [outFile] [--pair=YYYYMMDD_YYYYMMDD]
 * Behind a proxy set NODE_USE_ENV_PROXY=1.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fromUrl } from 'geotiff'
import { buildGrid, encodeGrid, MM_PER_RAD, type InsarFile } from '../src/earth/insar/grid'

const FRAME = '116A_11651_252525'
const TRACK = '116'
const ROOT = 'https://gws-access.jasmin.ac.uk/public/nceo_geohazards/LiCSAR_products.public'
const args = process.argv.slice(2)
const out = args.find((a) => !a.startsWith('--')) ?? 'public/insar/vaal.json'
const pair = args.find((a) => a.startsWith('--pair='))?.slice(7) ?? '20170412_20170530'
const FACTOR = 5
// Window: Vaal Dam, Vereeniging, Sebokeng, southern Johannesburg.
const WIN = { west: 27.3, east: 28.4, north: -26.2, south: -27.3 }

const iso = (s: string) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
const base = `${ROOT}/${TRACK}/${FRAME}/interferograms/${pair}/${pair}.geo.`

async function readWindow(kind: 'unw' | 'cc') {
  const img = await (await fromUrl(`${base}${kind}.tif`, { allowFullFile: false, blockSize: 4 * 1024 * 1024, cacheSize: 6, maxRanges: 1 })).getImage()
  const [x0, , , y1] = img.getBoundingBox()
  const [res] = img.getResolution()
  const win: [number, number, number, number] = [
    Math.round((WIN.west - x0) / res),
    Math.round((y1 - WIN.north) / res),
    Math.round((WIN.east - x0) / res),
    Math.round((y1 - WIN.south) / res),
  ]
  // Read in bands of rows with retries: the server drops connections when ~1000 range requests arrive at once.
  const w = win[2] - win[0]
  const h = win[3] - win[1]
  const BAND = 200
  const Ctor = kind === 'unw' ? Float32Array : Uint8Array
  const data = new Ctor(w * h)
  for (let y = 0; y < h; y += BAND) {
    const rows = Math.min(BAND, h - y)
    for (let attempt = 1; ; attempt++) {
      try {
        const r = await img.readRasters({ window: [win[0], win[1] + y, win[2], win[1] + y + rows], samples: [0] })
        data.set(r[0] as unknown as ArrayLike<number>, y * w)
        break
      } catch (e) {
        if (attempt >= 5) throw e
        await new Promise((res) => setTimeout(res, 1000 * attempt))
      }
    }
  }
  return { data: data as ArrayLike<number>, width: w, height: h, res, x0: x0 + win[0] * res, y1: y1 - win[1] * res }
}

const unw = await readWindow('unw')
const cc = await readWindow('cc')
if (unw.width !== cc.width || unw.height !== cc.height) throw new Error('unw and cc windows differ')
const g = buildGrid({ unw: unw.data, cc: cc.data, width: unw.width, height: unw.height, factor: FACTOR, minCoherence: 0.3, minValid: 0.5 })
if (g.validFraction < 0.2) throw new Error(`Only ${(g.validFraction * 100).toFixed(0)}% of cells are coherent; not publishing`)

const step = unw.res * FACTOR
const [d1, d2] = pair.split('_')
const file: InsarFile = {
  generatedAt: new Date().toISOString(),
  name: 'Vaal / Sebokeng',
  frame: FRAME,
  primaryDate: iso(d1),
  secondaryDate: iso(d2),
  bbox: { west: unw.x0, north: unw.y1, east: unw.x0 + g.cols * step, south: unw.y1 - g.rows * step },
  cols: g.cols,
  rows: g.rows,
  stepDeg: step,
  unit: 'mm LOS, positive toward satellite',
  data: encodeGrid(g.values),
  errorMm: 10,
  errorBasis:
    'Rule of thumb, not measured here: one unflattened interferogram carries atmospheric delay (typically several mm to ~1 cm), and values are relative to the window median, not to GNSS. LOS is mostly vertical plus some east-west.',
  method: `LiCSAR unwrapped phase x -${MM_PER_RAD.toFixed(4)} mm/rad, pixels with coherence < 0.3 dropped, ${FACTOR}x${FACTOR} block mean (about ${(step * 111).toFixed(2)} km cells), referenced to the window median.`,
  licence: 'UK Open Government Licence v3 (CEDA record for LiCSAR interferometry products)',
  attribution:
    'LiCSAR contains modified Copernicus Sentinel data 2017 analysed by the Centre for the Observation and Modelling of Earthquakes, Volcanoes and Tectonics (COMET). LiCSAR uses JASMIN, the UK collaborative data analysis environment (http://jasmin.ac.uk). Lazecky, M.; Maghsoudi, Y. (2022): LiCSAR interferometry products. NERC EDS Centre for Environmental Data Analysis. https://catalogue.ceda.ac.uk/uuid/52cda2e0e6c04272ae15ac836c1e8493',
  sourceUrl: `${ROOT}/${TRACK}/${FRAME}/interferograms/${pair}/`,
}
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(file))
const v = Array.from(g.values).filter((x) => x !== -32768)
console.log(`wrote ${out}: ${g.cols}x${g.rows} cells, ${(g.validFraction * 100).toFixed(0)}% coherent, reference ${g.referenceMm.toFixed(1)} mm, range ${Math.min(...v)}..${Math.max(...v)} mm`)
