/** Metadata written next to the clips by tools/magnify/magnify.py. */
export interface MagnifyMeta {
  title: string
  method: string
  fps: number
  frames: number
  bandHz: [number, number]
  alpha: number
  synthetic: boolean
  licence: string
  source: string
  errorNote: string
  /** Only present for synthetic clips with known ground truth. */
  tipAmpInPx?: number
  tipAmpOutPx?: number
  measuredGain?: number
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0

/** Returns null when the JSON does not have the shape we rely on. */
export function parseMeta(raw: unknown): MagnifyMeta | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  const band = r.bandHz
  if (!Array.isArray(band) || band.length !== 2 || !num(band[0]) || !num(band[1])) return null
  if (!str(r.title) || !str(r.method) || !num(r.fps) || !num(r.frames) || !num(r.alpha)) return null
  if (typeof r.synthetic !== 'boolean' || !str(r.licence) || !str(r.source) || !str(r.errorNote)) return null
  const meta: MagnifyMeta = {
    title: r.title, method: r.method, fps: r.fps, frames: r.frames, bandHz: [band[0], band[1]],
    alpha: r.alpha, synthetic: r.synthetic, licence: r.licence, source: r.source, errorNote: r.errorNote,
  }
  if (num(r.tipAmpInPx)) meta.tipAmpInPx = r.tipAmpInPx
  if (num(r.tipAmpOutPx)) meta.tipAmpOutPx = r.tipAmpOutPx
  if (num(r.measuredGain)) meta.measuredGain = r.measuredGain
  return meta
}

/** One-line summary shown in the panel. */
export function describeGain(m: MagnifyMeta): string {
  if (m.measuredGain == null || m.tipAmpInPx == null || m.tipAmpOutPx == null) {
    return 'No ground truth for this clip, so no gain is claimed.'
  }
  return `Tip motion ${m.tipAmpInPx.toFixed(2)} px -> ${m.tipAmpOutPx.toFixed(2)} px (x${m.measuredGain.toFixed(1)} measured, alpha ${m.alpha} requested).`
}
