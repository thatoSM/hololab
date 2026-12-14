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
  it('ignores co-moving pairs (docked vehicles, same-orbit neighbours) and distant altitudes', () => {
    const a = mk({ NORAD_CAT_ID: 1 })
    const docked = mk({ NORAD_CAT_ID: 2, MEAN_ANOMALY: 10.02 }) // ~2 km along-track, same orbit
    const far = mk({ NORAD_CAT_ID: 3, MEAN_MOTION: 13.5 })
    expect(screen([a], [docked, far], { fromMs: from, hours: 3, thresholdKm: 5 })).toEqual([])
    // Without the speed filter the neighbour is reported, proving the filter is what removes it.
    expect(screen([a], [docked], { fromMs: from, hours: 3, thresholdKm: 5, minRelSpeedKms: 0 }).length).toBeGreaterThan(0)
  })
  it('finds a fast crossing-orbit close approach and reports a sensible closing speed', () => {
    const a = mk({ NORAD_CAT_ID: 1 })
    // Same altitude, near-polar orbit: the orbits cross. Stage 1 finds roughly the right phase of B (1 deg steps, 120 km threshold),
    // stage 2 refines the phase in 0.02 deg steps so the miss distance gets under 5 km.
    const coarse = Array.from({ length: 360 }, (_, i) => mk({ NORAD_CAT_ID: 100 + i, INCLINATION: 98, RA_OF_ASC_NODE: 100, MEAN_ANOMALY: i }))
    const c = screen([a], coarse, { fromMs: from, hours: 4, thresholdKm: 120 })
    expect(c.length).toBeGreaterThan(0)
    const ma0 = c[0].secondary
    const fine = Array.from({ length: 200 }, (_, i) => mk({ NORAD_CAT_ID: 1000 + i, INCLINATION: 98, RA_OF_ASC_NODE: 100, MEAN_ANOMALY: ma0 - 2 + i * 0.02 }))
    const r = screen([a], fine, { fromMs: from, hours: 4, thresholdKm: 5 })
    expect(r.length).toBeGreaterThan(0)
    expect(r[0].missKm).toBeLessThan(5)
    expect(r[0].relSpeedKms).toBeGreaterThan(3)
    expect(r[0].relSpeedKms).toBeLessThan(16)
  })
  it('never pairs an object with itself', () => {
    const a = mk({ NORAD_CAT_ID: 1 })
    expect(screen([a], [a], { fromMs: from, hours: 1, thresholdKm: 5 })).toEqual([])
  })
})
