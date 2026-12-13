import { degreesToRadians, ecfToLookAngles } from './satellite'
import { stateAt, type Sat } from './propagate'
import { OBSERVER, ecefToScene, EARTH_RADIUS_KM } from '../geo'
import { sunDirection, sunElevation } from '../sun'

/** A satellite is visible to the naked eye when it is above this elevation, sunlit, and the observer's sky is dark. */
export const MIN_VISIBLE_ELEVATION_DEG = 10
/** Sun must be at least this far below the horizon (nautical-ish twilight; civil is -6). */
export const MAX_SUN_ELEVATION_DEG = -6
const STEP_S = 30

/** Cylindrical umbra test. `satKm` and `sunDir` must share a frame (here: scene axes). */
export function inEarthShadow(satKm: [number, number, number], sunDir: [number, number, number]): boolean {
  const dot = satKm[0] * sunDir[0] + satKm[1] * sunDir[1] + satKm[2] * sunDir[2]
  if (dot >= 0) return false
  const px = satKm[0] - dot * sunDir[0]
  const py = satKm[1] - dot * sunDir[1]
  const pz = satKm[2] - dot * sunDir[2]
  return Math.hypot(px, py, pz) < EARTH_RADIUS_KM
}

export interface Pass {
  startMs: number
  endMs: number
  maxElDeg: number
  maxElMs: number
  riseAzDeg: number
  setAzDeg: number
  /** True if at some point it is above the minimum elevation, sunlit and the sky is dark. */
  visible: boolean
  /** Peak elevation among the visible samples, if any. */
  maxVisibleElDeg: number | null
}

const obsGeo = { latitude: degreesToRadians(OBSERVER.lat), longitude: degreesToRadians(OBSERVER.lon), height: OBSERVER.altKm }

/** Passes over the observer in [fromMs, fromMs + hours]. Times are accurate to the 30 s step. */
export function findPasses(sat: Sat, fromMs: number, hours = 48, observerSunCheck = true): Pass[] {
  const passes: Pass[] = []
  let cur: Pass | null = null
  const end = fromMs + hours * 3600_000
  for (let t = fromMs; t <= end; t += STEP_S * 1000) {
    const date = new Date(t)
    const s = stateAt(sat, date)
    if (!s) continue
    const look = ecfToLookAngles(obsGeo, { x: s.x, y: s.y, z: s.z })
    const el = (look.elevation * 180) / Math.PI
    const az = (look.azimuth * 180) / Math.PI
    if (el > 0) {
      if (!cur) cur = { startMs: t, endMs: t, maxElDeg: el, maxElMs: t, riseAzDeg: az, setAzDeg: az, visible: false, maxVisibleElDeg: null }
      cur.endMs = t
      cur.setAzDeg = az
      if (el > cur.maxElDeg) {
        cur.maxElDeg = el
        cur.maxElMs = t
      }
      if (el >= MIN_VISIBLE_ELEVATION_DEG) {
        const scene = ecefToScene(s.x, s.y, s.z)
        const satKm: [number, number, number] = [scene[0] * EARTH_RADIUS_KM, scene[1] * EARTH_RADIUS_KM, scene[2] * EARTH_RADIUS_KM]
        const lit = !inEarthShadow(satKm, sunDirection(date))
        const dark = !observerSunCheck || sunElevation(date, OBSERVER.lat, OBSERVER.lon) <= MAX_SUN_ELEVATION_DEG
        if (lit && dark) {
          cur.visible = true
          cur.maxVisibleElDeg = Math.max(cur.maxVisibleElDeg ?? 0, el)
        }
      }
    } else if (cur) {
      passes.push(cur)
      cur = null
    }
  }
  if (cur) passes.push(cur)
  return passes
}

export function nextVisiblePass(sat: Sat, fromMs: number, hours = 48): Pass | null {
  return findPasses(sat, fromMs, hours).find((p) => p.visible) ?? null
}

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
export const compass = (deg: number) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]
