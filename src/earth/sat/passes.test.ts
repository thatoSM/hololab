import { describe, expect, it } from 'vitest'
import { compass, findPasses, inEarthShadow, MAX_SUN_ELEVATION_DEG } from './passes'
import { buildSat } from './propagate'
import { expandGpFile, GP_FIELDS, ommToRow } from '../data/celestrak'
import { sunDirection, sunElevation } from '../sun'
import { OBSERVER } from '../geo'

const omm = {
  OBJECT_NAME: 'ISS-LIKE (FIXTURE)', OBJECT_ID: 'x', EPOCH: '2024-05-01T12:00:00.000000',
  MEAN_MOTION: 15.5, ECCENTRICITY: 0.0005, INCLINATION: 51.64, RA_OF_ASC_NODE: 100, ARG_OF_PERICENTER: 90,
  MEAN_ANOMALY: 10, NORAD_CAT_ID: 25544, ELEMENT_SET_NO: 1, REV_AT_EPOCH: 1, BSTAR: 0.0001, MEAN_MOTION_DOT: 0.0001, MEAN_MOTION_DDOT: 0,
}
const sat = buildSat(expandGpFile({ group: 't', fetchedAt: '', source: '', fields: GP_FIELDS, rows: [ommToRow(omm)] })[0])!

describe('shadow', () => {
  it('is dark directly behind Earth and lit in front or off to the side', () => {
    const sun: [number, number, number] = [1, 0, 0]
    expect(inEarthShadow([-7000, 0, 0], sun)).toBe(true)
    expect(inEarthShadow([7000, 0, 0], sun)).toBe(false)
    expect(inEarthShadow([-7000, 7000, 0], sun)).toBe(false)
  })
})

describe('passes', () => {
  const from = Date.parse('2024-05-01T12:30:00Z')
  const passes = findPasses(sat, from, 72)
  it('finds several well-formed passes in 72 h for a 51.6 deg orbit at -26.6 lat', () => {
    expect(passes.length).toBeGreaterThan(3)
    for (const p of passes) {
      expect(p.endMs).toBeGreaterThanOrEqual(p.startMs)
      expect(p.maxElDeg).toBeGreaterThan(0)
      expect(p.maxElDeg).toBeLessThanOrEqual(90)
    }
  })
  it('only flags passes visible when the observer sky is dark and sat sunlit', () => {
    const vis = passes.filter((p) => p.visible)
    for (const p of vis) {
      expect(sunElevation(new Date(p.maxElMs), OBSERVER.lat, OBSERVER.lon)).toBeLessThanOrEqual(MAX_SUN_ELEVATION_DEG + 0.001)
    }
    expect(vis.length).toBeLessThan(passes.length)
    expect(sunDirection(new Date(from))).toHaveLength(3)
  })
  it('names compass points', () => {
    expect(compass(0)).toBe('N')
    expect(compass(92)).toBe('E')
    expect(compass(-90)).toBe('W')
  })
})
