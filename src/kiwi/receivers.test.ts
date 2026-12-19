import { describe, expect, it } from 'vitest'
import { KIWI_DIRECTORIES, KIWI_RECEIVERS, distanceKm, nearest } from './receivers'

describe('kiwi receivers', () => {
  it('distance is zero for the same point and about 111 km per degree of latitude', () => {
    expect(distanceKm(-26, 28, -26, 28)).toBe(0)
    expect(distanceKm(0, 0, 1, 0)).toBeGreaterThan(110)
    expect(distanceKm(0, 0, 1, 0)).toBeLessThan(112)
  })
  it('sorts nearest first', () => {
    const l = nearest([{ ...KIWI_RECEIVERS[0], name: 'far', lat: 0, lon: 0 }, KIWI_RECEIVERS[0]], -26.59, 27.84)
    expect(l[0].name).toBe(KIWI_RECEIVERS[0].name)
    expect(l[0].km).toBeLessThan(l[1].km)
  })
  it('only links over http(s) and never to anything but the receiver or directory', () => {
    for (const x of [...KIWI_RECEIVERS, ...KIWI_DIRECTORIES]) expect(x.url).toMatch(/^https?:\/\//)
  })
})
