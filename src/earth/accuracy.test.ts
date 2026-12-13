import { describe, expect, it } from 'vitest'
import { positionErrorKm, summarize } from './accuracy'

describe('accuracy', () => {
  it('is zero for identical points and ~111 km per degree of latitude', () => {
    const p = { lat: 10, lon: 20, altKm: 400 }
    expect(positionErrorKm(p, p)).toBeCloseTo(0, 6)
    const d = positionErrorKm({ lat: 0, lon: 0, altKm: 400 }, { lat: 1, lon: 0, altKm: 400 })
    expect(d).toBeGreaterThan(115)
    expect(d).toBeLessThan(120) // chord at 400 km altitude is about 1.0628 * 111
  })
  it('sees pure altitude differences', () => {
    expect(positionErrorKm({ lat: 5, lon: 5, altKm: 400 }, { lat: 5, lon: 5, altKm: 410 })).toBeCloseTo(10, 6)
  })
  it('summarises', () => {
    expect(summarize([3, 1, 2])).toMatchObject({ n: 3, minKm: 1, medianKm: 2, maxKm: 3, meanKm: 2 })
  })
})
