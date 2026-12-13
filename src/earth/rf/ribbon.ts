import { EARTH_RADIUS_KM, latLonToScene } from '../geo'

export interface TrackPoint {
  lat: number
  lon: number
}

/**
 * Builds a textured strip along a ground track. u runs across the swath (0..1), v along the track (0 = first point = start of pass).
 * This is an approximation: it ignores the scan-geometry distortion of the real image, so edges are only roughly georeferenced.
 */
export function buildRibbon(track: TrackPoint[], swathKm: number, lift = 0.003) {
  const n = track.length
  const positions = new Float32Array(n * 2 * 3)
  const uvs = new Float32Array(n * 2 * 2)
  const idx: number[] = []
  const P = track.map((t) => latLonToScene(t.lat, t.lon))
  const half = swathKm / 2 / EARTH_RADIUS_KM
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)]
    const b = P[Math.min(n - 1, i + 1)]
    const p = P[i]
    let t: [number, number, number] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const d = t[0] * p[0] + t[1] * p[1] + t[2] * p[2]
    t = [t[0] - d * p[0], t[1] - d * p[1], t[2] - d * p[2]]
    const tl = Math.hypot(...t) || 1
    t = [t[0] / tl, t[1] / tl, t[2] / tl]
    const s: [number, number, number] = [p[1] * t[2] - p[2] * t[1], p[2] * t[0] - p[0] * t[2], p[0] * t[1] - p[1] * t[0]]
    for (const [k, sign] of [[0, -1], [1, 1]] as const) {
      const q: [number, number, number] = [p[0] + sign * s[0] * half, p[1] + sign * s[1] * half, p[2] + sign * s[2] * half]
      const ql = Math.hypot(...q)
      const r = 1 + lift
      const o = (i * 2 + k) * 3
      positions[o] = (q[0] / ql) * r
      positions[o + 1] = (q[1] / ql) * r
      positions[o + 2] = (q[2] / ql) * r
      uvs[(i * 2 + k) * 2] = k
      uvs[(i * 2 + k) * 2 + 1] = n > 1 ? i / (n - 1) : 0
    }
    if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  return { positions, uvs, index: idx }
}
