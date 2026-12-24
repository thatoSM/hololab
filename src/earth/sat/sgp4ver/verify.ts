import { twoline2satrec } from '../../../../node_modules/satellite.js/dist/io.js'
import { sgp4 } from '../../../../node_modules/satellite.js/dist/propagation/sgp4.js'

export interface VerifyResult {
  satellites: number
  compared: number
  /** NORAD ids of rows where we return no position (the published error cases). */
  refused: string[]
  worstPositionKm: number
  worstPositionNorad: string
  worstVelocityKmS: number
}

/** Runs every row of the published `tcppver.out` against satellite.js. */
export function verifySgp4(tleText: string, referenceText: string): VerifyResult {
  const lines = tleText.split('\n').filter((l) => /^[12] /.test(l))
  const out: VerifyResult = { satellites: 0, compared: 0, refused: [], worstPositionKm: 0, worstPositionNorad: '', worstVelocityKmS: 0 }
  let satrec: ReturnType<typeof twoline2satrec> | null = null
  let id = ''
  for (const line of referenceText.split('\n')) {
    if (/ xx\s*$/.test(line)) {
      // Line 2 carries start/stop/step after column 69; cut it off.
      const l1 = lines[2 * out.satellites].slice(0, 69)
      satrec = twoline2satrec(l1, lines[2 * out.satellites + 1].slice(0, 69))
      id = l1.slice(2, 7)
      if (Number(id) !== Number(line.trim().split(/\s+/)[0])) throw new Error(`Test files out of step at ${id}`)
      out.satellites++
      continue
    }
    const n = line.trim().split(/\s+/).map(Number)
    if (!satrec || n.length < 7) continue
    const r = sgp4(satrec, n[0])
    if (!r || !r.position || !r.velocity) {
      out.refused.push(id)
      continue
    }
    out.compared++
    const dp = Math.hypot(r.position.x - n[1], r.position.y - n[2], r.position.z - n[3])
    if (dp > out.worstPositionKm) {
      out.worstPositionKm = dp
      out.worstPositionNorad = id
    }
    out.worstVelocityKmS = Math.max(out.worstVelocityKmS, Math.hypot(r.velocity.x - n[4], r.velocity.y - n[5], r.velocity.z - n[6]))
  }
  return out
}
