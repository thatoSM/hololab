import { latLonToScene, wrapLon } from './geo'

const D2R = Math.PI / 180
const R2D = 180 / Math.PI

/**
 * Subsolar point from the low-precision Astronomical Almanac formulas.
 * Good to roughly 0.01 deg for dates near J2000, i.e. far below what the globe can show.
 */
export function subsolarPoint(date: Date): { lat: number; lon: number } {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0
  const L = (280.46 + 0.9856474 * n) % 360
  const g = ((357.528 + 0.9856003 * n) % 360) * D2R
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R
  const eps = (23.439 - 0.0000004 * n) * D2R
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) * R2D
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda)) * R2D
  const gmst = (280.46061837 + 360.98564736629 * n) % 360
  return { lat: dec, lon: wrapLon(ra - gmst) }
}

/** Unit vector from Earth centre to the Sun, in scene coordinates. */
export function sunDirection(date: Date): [number, number, number] {
  const { lat, lon } = subsolarPoint(date)
  return latLonToScene(lat, lon)
}

/** Sun elevation in degrees above the horizon at a ground point. */
export function sunElevation(date: Date, lat: number, lon: number): number {
  const s = sunDirection(date)
  const p = latLonToScene(lat, lon)
  const dot = s[0] * p[0] + s[1] * p[1] + s[2] * p[2]
  return Math.asin(Math.max(-1, Math.min(1, dot))) * R2D
}
