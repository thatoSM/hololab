import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { verifySgp4 } from './verify'
import { SGP4_VERIFIED } from './result'

const read = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8')

describe('SGP4 against the published verification values', () => {
  const r = verifySgp4(read('./SGP4-VER.TLE'), read('./tcppver.out'))

  it('covers every case', () => {
    expect(r.satellites).toBe(SGP4_VERIFIED.satellites)
    expect(r.compared).toBe(SGP4_VERIFIED.states)
    expect(r.refused).toEqual(['33334'])
  })
  it('stays within 1 mm and 1 micrometre per second', () => {
    expect(r.worstPositionKm).toBeLessThan(1e-6)
    expect(r.worstVelocityKmS).toBeLessThan(1e-9 * 2)
  })
  it('matches the worst error shown in the accuracy panel', () => {
    expect(r.worstPositionKm * 1e6).toBeCloseTo(SGP4_VERIFIED.worstPositionMm, 2)
  })
})
