import { eciToEcf, eciToGeodetic, degreesLat, degreesLong, gstime, json2satrec, propagate, type SatRec, type OMMJsonObject } from './satellite'
import type { GpRecord } from '../data/celestrak'
import { STALE_AFTER, type Freshness } from '../freshness'

export interface Sat {
  name: string
  norad: number
  epochMs: number
  satrec: SatRec
  /** Orbital period in minutes. */
  periodMin: number
}

export function buildSat(r: GpRecord): Sat | null {
  try {
    const satrec = json2satrec(r.omm as unknown as OMMJsonObject)
    if (satrec.error) return null
    return { name: r.name, norad: r.norad, epochMs: r.epochMs, satrec, periodMin: 1440 / Number(r.omm.MEAN_MOTION) }
  } catch {
    return null
  }
}

/** Cheapest path (no geodetic conversion): ECEF km for bulk rendering. `gmst` is gstime(date), shared across satellites. */
export function ecefAt(sat: Sat, date: Date, gmst: number): { x: number; y: number; z: number } | null {
  const pv = propagate(sat.satrec, date)
  if (!pv) return null
  return eciToEcf(pv.position, gmst)
}

export interface SatState {
  /** ECEF km. */
  x: number
  y: number
  z: number
  latDeg: number
  lonDeg: number
  altKm: number
  /** Inertial speed, km/s. */
  speedKms: number
}

export function stateAt(sat: Sat, date: Date): SatState | null {
  const pv = propagate(sat.satrec, date)
  if (!pv) return null
  const gmst = gstime(date)
  const ecf = eciToEcf(pv.position, gmst)
  const geo = eciToGeodetic(pv.position, gmst)
  const v = pv.velocity
  return {
    x: ecf.x,
    y: ecf.y,
    z: ecf.z,
    latDeg: degreesLat(geo.latitude),
    lonDeg: degreesLong(geo.longitude),
    altKm: geo.height,
    speedKms: Math.hypot(v.x, v.y, v.z),
  }
}

/** ECEF samples of one full orbit starting at `date`. Note: in the Earth-fixed frame this is a ground-track-style path. */
export function orbitPath(sat: Sat, date: Date, samples = 120): { x: number; y: number; z: number }[] {
  const out: { x: number; y: number; z: number }[] = []
  const stepMs = (sat.periodMin * 60_000) / samples
  for (let i = 0; i <= samples; i++) {
    const s = stateAt(sat, new Date(date.getTime() + i * stepMs))
    if (s) out.push({ x: s.x, y: s.y, z: s.z })
  }
  return out
}

/**
 * Estimated error in km: 1 km at epoch plus 2 km per day away from the element-set epoch.
 * This is a rule-of-thumb assumption for LEO SGP4, NOT a measurement. The accuracy check
 * (README "Accuracy log") is where measured error gets recorded.
 */
export function satErrorKm(epochMs: number, atMs: number): number {
  return 1 + 2 * (Math.abs(atMs - epochMs) / 86400_000)
}

export function satFreshness(sat: Sat, atMs: number): Freshness {
  return {
    source: 'CelesTrak GP element set + SGP4 (satellite.js)',
    dataTime: sat.epochMs,
    estErrorKm: satErrorKm(sat.epochMs, atMs),
    errorBasis: '1 km + 2 km per day from element epoch (rule-of-thumb assumption, not yet measured).',
    stale: Math.abs(atMs - sat.epochMs) > STALE_AFTER.satEpoch,
  }
}
