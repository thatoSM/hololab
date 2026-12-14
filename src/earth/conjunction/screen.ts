import { propagate } from '../sat/satellite'
import type { Sat } from '../sat/propagate'

const MU = 398600.4418 // km^3/s^2
const R_EARTH = 6378.137
export const COARSE_KM = 300 // 30 s step * up to ~15 km/s closing speed => up to ~225 km between samples
export const STEP_S = 30

export interface Conjunction {
  primary: number // index into primaries
  secondary: number // index into secondaries
  tcaMs: number
  missKm: number
  relSpeedKms: number
}

/** Perigee/apogee altitude (km) from mean motion (rev/day) and eccentricity. */
export function altitudeBand(meanMotionRevDay: number, ecc: number): { perigee: number; apogee: number } {
  const n = (meanMotionRevDay * 2 * Math.PI) / 86400
  const a = Math.cbrt(MU / (n * n))
  return { perigee: a * (1 - ecc) - R_EARTH, apogee: a * (1 + ecc) - R_EARTH }
}

export function bandsOverlap(a: { perigee: number; apogee: number }, b: { perigee: number; apogee: number }, marginKm: number): boolean {
  return a.perigee - marginKm <= b.apogee && b.perigee - marginKm <= a.apogee
}

type V3 = [number, number, number]
function pos(sat: Sat, t: number): { p: V3; v: V3 } | null {
  const pv = propagate(sat.satrec, new Date(t))
  if (!pv) return null
  return { p: [pv.position.x, pv.position.y, pv.position.z], v: [pv.velocity.x, pv.velocity.y, pv.velocity.z] }
}
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Golden-section search for the minimum distance in [t0, t1] (ms). */
function refine(a: Sat, b: Sat, t0: number, t1: number): { t: number; d: number; v: number } | null {
  const phi = (Math.sqrt(5) - 1) / 2
  const f = (t: number) => {
    const pa = pos(a, t)
    const pb = pos(b, t)
    return pa && pb ? dist(pa.p, pb.p) : Infinity
  }
  let lo = t0
  let hi = t1
  let x1 = hi - phi * (hi - lo)
  let x2 = lo + phi * (hi - lo)
  let f1 = f(x1)
  let f2 = f(x2)
  while (hi - lo > 5) {
    if (f1 < f2) {
      hi = x2
      x2 = x1
      f2 = f1
      x1 = hi - phi * (hi - lo)
      f1 = f(x1)
    } else {
      lo = x1
      x1 = x2
      f1 = f2
      x2 = lo + phi * (hi - lo)
      f2 = f(x2)
    }
  }
  const t = (lo + hi) / 2
  const pa = pos(a, t)
  const pb = pos(b, t)
  if (!pa || !pb) return null
  return { t, d: dist(pa.p, pb.p), v: dist(pa.v, pb.v) }
}

export interface ScreenOptions {
  fromMs: number
  hours: number
  thresholdKm: number
  /** Altitude-band margin for the pre-filter (km). */
  marginKm?: number
  /**
   * Pairs closing slower than this (km/s) are co-moving, not conjunctions: docked vehicles and station modules
   * (found in the first real run: 200 "approaches" were all ISS/Tiangong modules at 0 km). Default 0.1.
   */
  minRelSpeedKms?: number
}

/**
 * Screens each primary against every secondary: coarse 30 s sampling, local-minimum detection, then golden-section refinement.
 * Uses SGP4 on mean elements, so miss distances carry the element-set error (km-level). Candidates, not collision probabilities.
 */
export function screen(primaries: Sat[], secondaries: Sat[], opts: ScreenOptions): Conjunction[] {
  const margin = opts.marginKm ?? 30
  const bands = (s: Sat) => altitudeBand(s.satrec.no * 1440 / (2 * Math.PI), s.satrec.ecco)
  const pb = primaries.map(bands)
  const sb = secondaries.map(bands)
  const cand = primaries.map((p, i) => {
    const list: number[] = []
    secondaries.forEach((s, j) => {
      if (s.norad !== p.norad && bandsOverlap(pb[i], sb[j], margin)) list.push(j)
    })
    return list
  })
  const need = new Set(cand.flat())
  const steps = Math.floor((opts.hours * 3600) / STEP_S) + 1
  // Rolling distance history per (primary, candidate): [d(i-2), d(i-1)]
  const hist = primaries.map((_, i) => new Float64Array(cand[i].length * 2).fill(Infinity))
  const out: Conjunction[] = []
  const secPos = new Map<number, V3>()
  for (let k = 0; k < steps; k++) {
    const t = opts.fromMs + k * STEP_S * 1000
    secPos.clear()
    for (const j of need) {
      const r = pos(secondaries[j], t)
      if (r) secPos.set(j, r.p)
    }
    for (let i = 0; i < primaries.length; i++) {
      const pp = pos(primaries[i], t)
      cand[i].forEach((j, c) => {
        const sp = secPos.get(j)
        const d = pp && sp ? dist(pp.p, sp) : Infinity
        const h = hist[i]
        const dPrevPrev = h[c * 2]
        const dPrev = h[c * 2 + 1]
        if (dPrev < COARSE_KM && dPrev <= dPrevPrev && dPrev <= d) {
          const r = refine(primaries[i], secondaries[j], t - 2 * STEP_S * 1000, t)
          if (r && r.d <= opts.thresholdKm && r.v >= (opts.minRelSpeedKms ?? 0.1)) out.push({ primary: i, secondary: j, tcaMs: r.t, missKm: r.d, relSpeedKms: r.v })
        }
        h[c * 2] = dPrev
        h[c * 2 + 1] = d
      })
    }
  }
  return out.sort((a, b) => a.missKm - b.missKm)
}
