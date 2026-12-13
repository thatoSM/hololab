import { describe, expect, it } from 'vitest'
import { altitudeBand, bandsOverlap, screen } from './screen'
import { buildSat } from '../sat/propagate'
import { expandGpFile, GP_FIELDS, ommToRow } from '../data/celestrak'

const mk = (over: Record<string, number | string>) => {
  const omm = {
    OBJECT_NAME: 'FIX', OBJECT_ID: 'x', EPOCH: '2024-05-01T12:00:00.000000', MEAN_MOTION: 15.5, ECCENTRICITY: 0.0005, INCLINATION: 51.64,
    RA_OF_ASC_NODE: 100, ARG_OF_PERICENTER: 90, MEAN_ANOMALY: 10, NORAD_CAT_ID: 1, ELEMENT_SET_NO: 1, REV_AT_EPOCH: 1, BSTAR: 0, MEAN_MOTION_DOT: 0, MEAN_MOTION_DDOT: 0, ...over,
  }
  return buildSat(expandGpFile({ group: 't', fetchedAt: '', source: '', fields: GP_FIELDS, rows: [ommToRow(omm)] })[0])!
}
const from = Date.parse('2024-05-01T12:00:00Z')

describe('screening (synthetic fixtures)', () => {
  it('computes an ISS-like altitude band (~400 km)', () => {
    const b = altitudeBand(15.5, 0.0005)
    expect(b.perigee).toBeGreaterThan(350)
    expect(b.apogee).toBeLessThan(450)
  })
  it('prefilters non-overlapping altitude bands', () => {
    expect(bandsOverlap({ perigee: 400, apogee: 410 }, { perigee: 800, apogee: 810 }, 30)).toBe(false)
    expect(bandsOverlap({ perigee: 400, apogee: 410 }, { perigee: 420, apogee: 430 }, 30)).toBe(true)
  })
  it('finds a close approach for a near-co-orbital pair and none for a distant altitude', () => {
    const a = mk({ NORAD_CAT_ID: 1 })
    // ~0.02 deg of mean anomaly ahead on the same orbit: about 2.4 km along-track.
    const b = mk({ NORAD_CAT_ID: 2, MEAN_ANOMALY: 10.02 })
    const far = mk({ NORAD_CAT_ID: 3, MEAN_MOTION: 13.5 })
    const r = screen([a], [b, far], { fromMs: from, hours: 3, thresholdKm: 5 })
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((c) => c.secondary === 0)).toBe(true)
    expect(r[0].missKm).toBeLessThan(5)
    expect(r[0].missKm).toBeGreaterThan(0.5)
  })
  it('never pairs an object with itself', () => {
    const a = mk({ NORAD_CAT_ID: 1 })
    expect(screen([a], [a], { fromMs: from, hours: 1, thresholdKm: 5 })).toEqual([])
  })
})
