/**
 * InSAR line-of-sight (LOS) displacement grid: processing, encoding and lookup.
 * Source product: COMET LiCSAR unwrapped interferogram (Sentinel-1, C-band). Shared by the build script and the app.
 */

/** Sentinel-1 radar wavelength in mm (C-band, 5.405 GHz). */
export const S1_WAVELENGTH_MM = 55.465763
/** mm of LOS displacement per radian of unwrapped phase: lambda / (4 pi). */
export const MM_PER_RAD = S1_WAVELENGTH_MM / (4 * Math.PI)
export const NODATA = -32768

export interface InsarFile {
  generatedAt: string
  /** Short label of the layer, e.g. "Vaal / Sebokeng". */
  name: string
  frame: string
  /** Acquisition dates of the two Sentinel-1 images (ISO). Displacement is secondary minus primary. */
  primaryDate: string
  secondaryDate: string
  bbox: { west: number; south: number; east: number; north: number }
  cols: number
  rows: number
  /** Cell size in degrees (square cells). */
  stepDeg: number
  /** Unit of the integer grid values. */
  unit: 'mm LOS, positive toward satellite'
  /** Row-major, north row first, little-endian int16, base64. NODATA (-32768) marks masked cells. */
  data: string
  /** Honest error model for the displayed values, and where it comes from. */
  errorMm: number
  errorBasis: string
  method: string
  licence: string
  attribution: string
  sourceUrl: string
}

/** Block-average unwrapped phase to mm LOS, mask low coherence, reference to the window median. */
export function buildGrid(opts: {
  unw: ArrayLike<number>
  cc: ArrayLike<number>
  width: number
  height: number
  factor: number
  /** Coherence (0..1) below which a pixel is dropped. */
  minCoherence: number
  /** Fraction of valid pixels a block needs. */
  minValid: number
}): { cols: number; rows: number; values: Int16Array; referenceMm: number; validFraction: number } {
  const { unw, cc, width, height, factor, minCoherence, minValid } = opts
  const cols = Math.floor(width / factor)
  const rows = Math.floor(height / factor)
  const out = new Float32Array(cols * rows).fill(NaN)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0
      let n = 0
      for (let y = 0; y < factor; y++) {
        for (let x = 0; x < factor; x++) {
          const i = (r * factor + y) * width + c * factor + x
          const p = unw[i]
          // LiCSAR writes 0 for unwrapped-nothing; real phase of exactly 0.0 is vanishingly unlikely.
          if (!Number.isFinite(p) || p === 0 || cc[i] / 255 < minCoherence) continue
          sum += p
          n++
        }
      }
      if (n >= minValid * factor * factor) out[r * cols + c] = (sum / n) * -MM_PER_RAD
    }
  }
  const valid = Array.from(out).filter(Number.isFinite).sort((a, b) => a - b)
  const referenceMm = valid.length ? valid[Math.floor(valid.length / 2)] : 0
  const values = new Int16Array(cols * rows)
  for (let i = 0; i < out.length; i++) {
    values[i] = Number.isFinite(out[i]) ? Math.max(-32767, Math.min(32767, Math.round(out[i] - referenceMm))) : NODATA
  }
  return { cols, rows, values, referenceMm, validFraction: valid.length / out.length }
}

export function encodeGrid(v: Int16Array): string {
  const bytes = new Uint8Array(v.length * 2)
  const dv = new DataView(bytes.buffer)
  v.forEach((x, i) => dv.setInt16(i * 2, x, true))
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

export function decodeGrid(b64: string, cols: number, rows: number): Int16Array {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  const out = new Int16Array(cols * rows)
  const dv = new DataView(bytes.buffer)
  for (let i = 0; i < out.length; i++) out[i] = dv.getInt16(i * 2, true)
  return out
}

/** Validates a parsed file; throws on anything the renderer could not handle. */
export function parseInsar(j: unknown): { file: InsarFile; values: Int16Array } {
  const f = j as InsarFile
  if (!f || typeof f.data !== 'string' || !(f.cols > 0) || !(f.rows > 0) || !f.bbox) throw new Error('Unexpected InSAR file')
  const values = decodeGrid(f.data, f.cols, f.rows)
  return { file: f, values }
}

/** LOS displacement in mm at a point, or null outside the grid or on masked cells. */
export function valueAt(file: InsarFile, values: Int16Array, lat: number, lon: number): number | null {
  const { west, north } = file.bbox
  const c = Math.floor((lon - west) / file.stepDeg)
  const r = Math.floor((north - lat) / file.stepDeg)
  if (c < 0 || r < 0 || c >= file.cols || r >= file.rows) return null
  const v = values[r * file.cols + c]
  return v === NODATA ? null : v
}

/** Diverging colour: blue = toward satellite (+), red = away (-), clipped at +-limitMm. Returns [r,g,b] 0..255. */
export function colorFor(mm: number, limitMm = 25): [number, number, number] {
  const t = Math.max(-1, Math.min(1, mm / limitMm))
  const a = Math.abs(t)
  const w = 235
  return t >= 0 ? [Math.round(w - a * (w - 30)), Math.round(w - a * (w - 140)), 255] : [255, Math.round(w - a * (w - 60)), Math.round(w - a * (w - 40))]
}

/** Data age is always measured from the second acquisition; this layer is historical, never "live". */
export function insarFreshness(file: InsarFile, now: number) {
  const dataTime = Date.parse(file.secondaryDate)
  return {
    source: 'COMET LiCSAR (Sentinel-1)',
    dataTime,
    estErrorKm: file.errorMm / 1e6,
    errorBasis: file.errorBasis,
    // Not a live feed: anything older than 60 days is flagged so it is never mistaken for current movement.
    stale: now - dataTime > 60 * 86400_000,
  }
}
