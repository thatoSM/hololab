import { describe, expect, it } from 'vitest'
import { parseUsgs } from './usgs'
import { deadReckon, flightErrorKm, parseOpenSky } from './opensky'

// Small hand-made fixtures that follow the documented shapes. They are NOT live data.
describe('parseUsgs', () => {
  it('parses features and skips ones without magnitude', () => {
    const r = parseUsgs({
      metadata: { generated: 1700000000000 },
      features: [
        { id: 'a', properties: { mag: 4.5, place: '10 km N of X', time: 1699999000000, url: 'u' }, geometry: { coordinates: [27.8, -26.6, 8] } },
        { id: 'b', properties: { mag: null, place: null, time: 1 }, geometry: { coordinates: [0, 0, 0] } },
      ],
    })
    expect(r.quakes).toHaveLength(1)
    expect(r.quakes[0]).toMatchObject({ lat: -26.6, lon: 27.8, depthKm: 8, mag: 4.5 })
    expect(r.generated).toBe(1700000000000)
  })
  it('rejects junk', () => {
    expect(() => parseUsgs({})).toThrow()
  })
})

describe('parseOpenSky', () => {
  const row = ['abc123', 'SAA123  ', 'South Africa', 1700000000, 1700000001, 28.0, -26.0, 10000, false, 230, 90, 0, null, 10100, null, false, 0]
  it('parses state vectors and drops ones without a position', () => {
    const r = parseOpenSky({ time: 1700000005, states: [row, ['x', null, '', null, null, null, null, null, false, null, null, null, null, null, null, false, 0]] })
    expect(r.flights).toHaveLength(1)
    expect(r.flights[0]).toMatchObject({ callsign: 'SAA123', altM: 10100, posTimeMs: 1700000000000 })
  })
  it('handles null states', () => {
    expect(parseOpenSky({ time: 1, states: null }).flights).toEqual([])
  })
  it('dead-reckons east and grows error with age', () => {
    const f = parseOpenSky({ time: 1, states: [row] }).flights[0]
    const p = deadReckon(f, f.posTimeMs + 10_000)
    expect(p.lon).toBeGreaterThan(f.lon)
    expect(p.lat).toBeCloseTo(f.lat, 3)
    expect(flightErrorKm(f, f.posTimeMs + 60_000)).toBeGreaterThan(flightErrorKm(f, f.posTimeMs))
  })
})
