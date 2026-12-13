import { describe, expect, it } from 'vitest'
import { computeScenePositions } from './bulk'
import { buildSat, stateAt } from './propagate'
import { expandGpFile, GP_FIELDS, ommToRow } from '../data/celestrak'
import { ecefToScene } from '../geo'

const omm = {
  OBJECT_NAME: 'FIXTURE', OBJECT_ID: 'x', EPOCH: '2024-05-01T12:00:00.000000', MEAN_MOTION: 15.5, ECCENTRICITY: 0.0005, INCLINATION: 51.64,
  RA_OF_ASC_NODE: 100, ARG_OF_PERICENTER: 90, MEAN_ANOMALY: 10, NORAD_CAT_ID: 1, ELEMENT_SET_NO: 1, REV_AT_EPOCH: 1, BSTAR: 0.0001, MEAN_MOTION_DOT: 0.0001, MEAN_MOTION_DDOT: 0,
}
const sat = buildSat(expandGpFile({ group: 't', fetchedAt: '', source: '', fields: GP_FIELDS, rows: [ommToRow(omm)] })[0])!

describe('computeScenePositions', () => {
  it('matches stateAt and hides missing satellites at the origin', () => {
    const t = Date.parse('2024-05-01T13:00:00Z')
    const out = new Float32Array(6)
    computeScenePositions([sat, null], t, out)
    const s = stateAt(sat, new Date(t))!
    const p = ecefToScene(s.x, s.y, s.z)
    expect(out[0]).toBeCloseTo(p[0], 4)
    expect(out[1]).toBeCloseTo(p[1], 4)
    expect(out[2]).toBeCloseTo(p[2], 4)
    expect([out[3], out[4], out[5]]).toEqual([0, 0, 0])
  })
  it('keeps a LEO satellite just above the surface (radius 1.05 to 1.10 Earth radii)', () => {
    const out = new Float32Array(3)
    computeScenePositions([sat], Date.parse('2024-05-01T13:00:00Z'), out)
    expect(Math.hypot(out[0], out[1], out[2])).toBeGreaterThan(1.04)
    expect(Math.hypot(out[0], out[1], out[2])).toBeLessThan(1.1)
  })
})
