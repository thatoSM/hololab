import { gstime } from './satellite'
import { ecefAt, type Sat } from './propagate'
import { ecefToScene } from '../geo'

/** Fills `out` (length 3n) with scene-space positions at time `t`. Failed propagations go to the origin (hidden inside the globe). */
export function computeScenePositions(sats: (Sat | null)[], t: number, out: Float32Array): void {
  const date = new Date(t)
  const gmst = gstime(date)
  for (let i = 0; i < sats.length; i++) {
    const s = sats[i]
    const e = s ? ecefAt(s, date, gmst) : null
    if (e) {
      const p = ecefToScene(e.x, e.y, e.z)
      out[i * 3] = p[0]
      out[i * 3 + 1] = p[1]
      out[i * 3 + 2] = p[2]
    } else {
      out[i * 3] = out[i * 3 + 1] = out[i * 3 + 2] = 0
    }
  }
}
