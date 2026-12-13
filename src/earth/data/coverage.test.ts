import { describe, expect, it } from 'vitest'
import { accumulateCoverage, gapCells } from './coverage'
import type { Flight } from './opensky'

const f = (lat: number, lon: number): Flight => ({ key: 'k', callsign: 'X', country: '', lat, lon, altM: 1, speedMs: 1, trackDeg: 0, vrMs: 0, onGround: false, posTimeMs: 0 })

describe('coverage', () => {
  it('starts with every cell as a gap and removes cells that have reports', () => {
    const seen = new Set<string>()
    const all = gapCells(seen, { lamin: -30, lomin: 20, lamax: -26, lomax: 24 })
    expect(all).toHaveLength(4) // 2 x 2 cells of 2 deg
    expect(accumulateCoverage(seen, [f(-27.5, 21.0), f(-27.9, 21.9)])).toBe(1)
    expect(gapCells(seen, { lamin: -30, lomin: 20, lamax: -26, lomax: 24 })).toHaveLength(3)
  })
  it('puts negative coordinates in the right cell', () => {
    const seen = new Set<string>()
    accumulateCoverage(seen, [f(-26.59, 27.84)])
    expect(seen.has('-28|26')).toBe(true)
  })
})
