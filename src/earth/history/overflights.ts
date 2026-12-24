import { degreesToRadians, ecfToLookAngles, gstime } from '../sat/satellite'
import { buildSat, ecefAt, satErrorKm, type Sat } from '../sat/propagate'
import type { GpRecord } from '../data/celestrak'

export const HISTORY_DAYS = 7
/** "Passed over" means the satellite got at least this high above the horizon at the clicked place. */
export const MIN_OVERHEAD_DEG = 45
/** Orbits of 225 min or longer (geostationary and other deep space) hang in view rather than pass over. */
const MAX_PERIOD_MIN = 225
const COARSE_S = 60
const FINE_S = 5
/** A pass peaking above 45 degrees is always above this at the nearest 60 s sample. */
const CANDIDATE_DEG = 20

export interface Overpass {
  timeMs: number
  maxElDeg: number
  /** Rule-of-thumb position error at that time, from the element set's age. */
  estErrorKm: number
}

export interface SatPasses {
  norad: number
  name: string
  epochMs: number
  passes: Overpass[]
}

/** Every time each satellite peaked above `MIN_OVERHEAD_DEG` at (lat, lon) in [fromMs, toMs], to within 5 s. */
export function findOverflights(records: readonly GpRecord[], lat: number, lon: number, fromMs: number, toMs: number): SatPasses[] {
  const observer = { latitude: degreesToRadians(lat), longitude: degreesToRadians(lon), height: 0 }
  const times: number[] = []
  for (let t = fromMs; t <= toMs; t += COARSE_S * 1000) times.push(t)
  const gmsts = times.map((t) => gstime(new Date(t)))

  const elevation = (sat: Sat, t: number, gmst = gstime(new Date(t))): number => {
    const p = ecefAt(sat, new Date(t), gmst)
    return p ? (ecfToLookAngles(observer, p).elevation * 180) / Math.PI : -90
  }

  const out: SatPasses[] = []
  const seen = new Set<number>()
  for (const r of records) {
    if (seen.has(r.norad)) continue
    seen.add(r.norad)
    const sat = buildSat(r)
    if (!sat || !(sat.periodMin < MAX_PERIOD_MIN)) continue
    const passes: Overpass[] = []
    let best: { t: number; el: number } | null = null
    const finish = () => {
      if (!best) return
      let peak = best
      const end = Math.min(toMs, best.t + COARSE_S * 1000)
      for (let t = Math.max(fromMs, best.t - COARSE_S * 1000); t <= end; t += FINE_S * 1000) {
        const el = elevation(sat, t)
        if (el > peak.el) peak = { t, el }
      }
      if (peak.el >= MIN_OVERHEAD_DEG) passes.push({ timeMs: peak.t, maxElDeg: peak.el, estErrorKm: satErrorKm(sat.epochMs, peak.t) })
      best = null
    }
    for (let i = 0; i < times.length; i++) {
      const el = elevation(sat, times[i], gmsts[i])
      if (el < CANDIDATE_DEG) finish()
      else if (!best || el > best.el) best = { t: times[i], el }
    }
    finish()
    if (passes.length) out.push({ norad: sat.norad, name: sat.name, epochMs: sat.epochMs, passes })
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}
