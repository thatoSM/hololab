import { describe, expect, it } from 'vitest'
import { subsolarPoint, sunElevation } from './sun'

describe('sun', () => {
  it('has ~0 declination near the March equinox and ~23.4 at the June solstice', () => {
    expect(Math.abs(subsolarPoint(new Date('2024-03-20T03:06:00Z')).lat)).toBeLessThan(0.5)
    expect(subsolarPoint(new Date('2024-06-20T20:51:00Z')).lat).toBeCloseTo(23.44, 1)
    expect(subsolarPoint(new Date('2024-12-21T09:21:00Z')).lat).toBeCloseTo(-23.44, 1)
  })
  it('puts the subsolar point near lon 0 at 12:00 UTC (equation of time <= ~4 deg)', () => {
    const { lon } = subsolarPoint(new Date('2024-04-15T12:00:00Z'))
    expect(Math.abs(lon)).toBeLessThan(4.5)
  })
  it('gives a high sun over Sebokeng at local midday in December and night at local midnight', () => {
    // SAST = UTC+2, solar noon over lon 27.84 is near 10:09 UTC.
    expect(sunElevation(new Date('2024-12-21T10:10:00Z'), -26.59, 27.84)).toBeGreaterThan(85)
    expect(sunElevation(new Date('2024-12-21T22:10:00Z'), -26.59, 27.84)).toBeLessThan(-30)
  })
})
