import { degreesToRadians, geodeticToEcf } from './sat/satellite'

export interface GeoPoint {
  lat: number
  lon: number
  altKm: number
}

/** 3D straight-line distance in km between two geodetic points. */
export function positionErrorKm(a: GeoPoint, b: GeoPoint): number {
  const ea = geodeticToEcf({ latitude: degreesToRadians(a.lat), longitude: degreesToRadians(a.lon), height: a.altKm })
  const eb = geodeticToEcf({ latitude: degreesToRadians(b.lat), longitude: degreesToRadians(b.lon), height: b.altKm })
  return Math.hypot(ea.x - eb.x, ea.y - eb.y, ea.z - eb.z)
}

export const ISS_LIVE_URL = 'https://api.wheretheiss.at/v1/satellites/25544'

export interface IssLive extends GeoPoint {
  timestampMs: number
}

export async function fetchIssLive(signal?: AbortSignal): Promise<IssLive> {
  const res = await fetch(ISS_LIVE_URL, { signal })
  if (!res.ok) throw new Error(`wheretheiss.at HTTP ${res.status}`)
  const j = await res.json()
  return { lat: j.latitude, lon: j.longitude, altKm: j.altitude, timestampMs: j.timestamp * 1000 }
}

export function summarize(errors: number[]) {
  const s = [...errors].sort((a, b) => a - b)
  const mean = s.reduce((x, y) => x + y, 0) / s.length
  return { n: s.length, minKm: s[0], medianKm: s[Math.floor(s.length / 2)], meanKm: mean, maxKm: s[s.length - 1] }
}
