import { describe, expect, it } from 'vitest'
import { ecefToScene, latLonToScene, wrapLon } from './geo'

describe('geo', () => {
  it('puts lon 0 on +x, lon 90E on -z, north pole on +y', () => {
    const [x, y, z] = latLonToScene(0, 0)
    expect(x).toBeCloseTo(1)
    expect(y).toBeCloseTo(0)
    expect(z).toBeCloseTo(0)
    const [, , z90] = latLonToScene(0, 90)
    expect(z90).toBeCloseTo(-1)
    expect(latLonToScene(90, 0)[1]).toBeCloseTo(1)
  })
  it('agrees with ecefToScene', () => {
    const [a, b, c] = latLonToScene(0, 90)
    const [d, e, f] = ecefToScene(0, 6371, 0)
    expect(a).toBeCloseTo(d)
    expect(b).toBeCloseTo(e)
    expect(c).toBeCloseTo(f)
  })
  it('wraps longitude', () => {
    expect(wrapLon(190)).toBe(-170)
    expect(wrapLon(-190)).toBe(170)
  })
})
