import { describe, expect, it } from 'vitest'
import { findOverflights, MIN_OVERHEAD_DEG } from './overflights'
import { cropUrl, onePerPass, parseScenes, sceneFor } from './catalogue'
import { expandGpFile, GP_FIELDS, ommToRow } from '../data/celestrak'
import { buildSat, stateAt } from '../sat/propagate'

const omm = {
  OBJECT_NAME: 'ISS-LIKE (FIXTURE)', OBJECT_ID: 'x', EPOCH: '2024-05-01T12:00:00.000000',
  MEAN_MOTION: 15.5, ECCENTRICITY: 0.0005, INCLINATION: 51.64, RA_OF_ASC_NODE: 100, ARG_OF_PERICENTER: 90,
  MEAN_ANOMALY: 10, NORAD_CAT_ID: 25544, ELEMENT_SET_NO: 1, REV_AT_EPOCH: 1, BSTAR: 0.0001, MEAN_MOTION_DOT: 0.0001, MEAN_MOTION_DDOT: 0,
}
const records = expandGpFile({ group: 't', fetchedAt: '', source: '', fields: GP_FIELDS, rows: [ommToRow(omm)] })

describe('overflights', () => {
  const to = Date.parse('2024-05-01T12:00:00Z')
  const from = to - 7 * 86400_000

  it('finds a pass straight over the point under the satellite', () => {
    const at = to - 3 * 86400_000 + 1_234_000
    const s = stateAt(buildSat(records[0])!, new Date(at))!
    const [found] = findOverflights(records, s.latDeg, s.lonDeg, from, to)
    const hit = found.passes.find((p) => Math.abs(p.timeMs - at) <= 10_000)
    expect(hit?.maxElDeg).toBeGreaterThan(85)
  })

  it('agrees with a brute-force 5 s search', () => {
    const [found] = findOverflights(records, -26.59, 27.84, from, to)
    let count = 0
    let above = false
    const sat = buildSat(records[0])!
    const D = Math.PI / 180
    for (let t = from; t <= to; t += 5000) {
      const s = stateAt(sat, new Date(t))!
      // Spherical-Earth central angle for 45 deg elevation is a close stand-in; compare counts within one.
      const cos = Math.sin(-26.59 * D) * Math.sin(s.latDeg * D) + Math.cos(-26.59 * D) * Math.cos(s.latDeg * D) * Math.cos((s.lonDeg - 27.84) * D)
      const limit = 45 * D - Math.asin((6371 / (6371 + s.altKm)) * Math.cos(45 * D))
      const over = Math.acos(Math.min(1, cos)) <= limit
      if (over && !above) count++
      above = over
    }
    expect(count).toBeGreaterThan(0)
    expect(Math.abs(found.passes.length - count)).toBeLessThanOrEqual(1)
    for (const p of found.passes) expect(p.maxElDeg).toBeGreaterThanOrEqual(MIN_OVERHEAD_DEG)
  })
})

describe('picture catalogue', () => {
  const item = (id: string, platform: string, datetime: string, cloud: number, collection = 'sentinel-2-l2a') => ({
    id,
    collection,
    properties: { platform, datetime, 'eo:cloud_cover': cloud },
  })
  const json = {
    features: [
      item('a', 'Sentinel-2B', '2026-12-20T08:00:00Z', 60),
      item('b', 'Sentinel-2B', '2026-12-20T08:00:20Z', 5),
      item('c', 'landsat-9', '2026-12-18T07:40:00Z', 12, 'landsat-c2-l2'),
      item('d', 'landsat-9', '2026-12-17T07:40:00Z', 1, 'something-else'),
    ],
  }

  it('keeps one picture per pass, the least cloudy, newest first', () => {
    const scenes = onePerPass(parseScenes(json, -26.59, 27.84))
    expect(scenes.map((s) => s.id)).toEqual(['b', 'c'])
    expect(sceneFor(scenes, 42063, Date.parse('2026-12-20T08:03:00Z'))?.id).toBe('b')
    expect(sceneFor(scenes, 40697, Date.parse('2026-12-20T08:00:00Z'))).toBeNull()
  })
  it('matches a Sentinel-2 pass that peaks well after the imaging run started', () => {
    // Real case: S2A item of 2026-12-23, computed overhead 1494 s after the catalogue time.
    const scenes = parseScenes({ features: [item('s', 'sentinel-2a', '2026-12-23T07:52:41Z', 1), item('l', 'landsat-9', '2026-12-11T08:02:32Z', 13, 'landsat-c2-l2')] }, -26.59, 27.84)
    expect(sceneFor(scenes, 40697, Date.parse('2026-12-23T08:17:35Z'))?.id).toBe('s')
    expect(sceneFor(scenes, 40697, Date.parse('2026-12-23T09:58:00Z'))).toBeNull()
    expect(sceneFor(scenes, 49260, Date.parse('2026-12-11T08:27:00Z'))).toBeNull()
  })
  it('asks for a square around the clicked place', () => {
    const url = cropUrl('sentinel-2-l2a', 'b', -26.59, 27.84)
    expect(url).toContain('/bbox/27.7897,-26.6350,27.8903,-26.5450/512x512.png?collection=sentinel-2-l2a&item=b&')
  })
  it('rejects a reply that is not a catalogue page', () => {
    expect(() => parseScenes({}, 0, 0)).toThrow()
  })
})
