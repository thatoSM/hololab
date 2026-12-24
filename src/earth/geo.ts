export const EARTH_RADIUS_KM = 6371
/** Sebokeng, South Africa (CLAUDE.md). */
export const OBSERVER = { lat: -26.59, lon: 27.84, altKm: 1.5, name: 'Sebokeng' }

const D2R = Math.PI / 180

/**
 * Lat/lon (degrees) to scene coordinates. Scene unit = Earth radius.
 * Matches three's SphereGeometry UV layout: lon 0 on +x, lon 90E on -z, north on +y.
 * Sphere (not WGS84) so ground objects can sit up to ~20 km off the true surface in the display only.
 */
export function latLonToScene(lat: number, lon: number, altKm = 0): [number, number, number] {
  const r = 1 + altKm / EARTH_RADIUS_KM
  const la = lat * D2R
  const lo = lon * D2R
  return [r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo)]
}

/** ECEF km (z north, x through lon 0) to scene coordinates. */
export function ecefToScene(x: number, y: number, z: number): [number, number, number] {
  return [x / EARTH_RADIUS_KM, z / EARTH_RADIUS_KM, -y / EARTH_RADIUS_KM]
}

/** Inverse of `latLonToScene` for any point on or above the globe. */
export function sceneToLatLon(x: number, y: number, z: number): { lat: number; lon: number } {
  const r = Math.hypot(x, y, z)
  return { lat: Math.asin(y / r) / D2R, lon: Math.atan2(-z, x) / D2R }
}

export function wrapLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180
}
