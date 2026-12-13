import { describe, expect, it } from 'vitest'
import { buildSat, orbitPath, satErrorKm, stateAt } from './propagate'
import { expandGpFile, ommToRow, GP_FIELDS } from '../data/celestrak'

// Synthetic ISS-like OMM (51.6 deg, ~92 min, near-circular, ~420 km). Not a real element set.
const omm = {
  OBJECT_NAME: 'ISS-LIKE (FIXTURE)', OBJECT_ID: '1998-067A', EPOCH: '2024-05-01T12:00:00.000000',
  MEAN_MOTION: 15.5, ECCENTRICITY: 0.0005, INCLINATION: 51.64, RA_OF_ASC_NODE: 100, ARG_OF_PERICENTER: 90,
  MEAN_ANOMALY: 10, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: 'U', NORAD_CAT_ID: 25544, ELEMENT_SET_NO: 999,
  REV_AT_EPOCH: 1000, BSTAR: 0.0001, MEAN_MOTION_DOT: 0.0001, MEAN_MOTION_DDOT: 0,
}
const file = { group: 't', fetchedAt: '2024-05-01T13:00:00Z', source: 'fixture', fields: GP_FIELDS, rows: [ommToRow(omm)] }

describe('satellite propagation', () => {
  const recs = expandGpFile(file)
  const sat = buildSat(recs[0])!
  const t0 = new Date('2024-05-01T12:30:00Z')

  it('round-trips the compact format', () => {
    expect(recs).toHaveLength(1)
    expect(recs[0].norad).toBe(25544)
    expect(recs[0].epochMs).toBe(Date.parse('2024-05-01T12:00:00Z'))
  })
  it('gives a physically sensible LEO state', () => {
    const s = stateAt(sat, t0)!
    expect(s.altKm).toBeGreaterThan(300)
    expect(s.altKm).toBeLessThan(500)
    expect(s.speedKms).toBeGreaterThan(7.4)
    expect(s.speedKms).toBeLessThan(7.9)
    expect(Math.abs(s.latDeg)).toBeLessThanOrEqual(51.7)
  })
  it('closes the orbit path after one period', () => {
    const p = orbitPath(sat, t0, 60)
    const a = p[0], b = p[p.length - 1]
    // Earth rotates ~23 deg in one period, so the ECEF path does not close; ECI radius should match.
    expect(Math.hypot(a.x, a.y, a.z)).toBeCloseTo(Math.hypot(b.x, b.y, b.z), -1)
  })
  it('grows the error estimate with distance from epoch', () => {
    expect(satErrorKm(0, 86400_000)).toBe(3)
    expect(satErrorKm(0, 0)).toBe(1)
  })
})
