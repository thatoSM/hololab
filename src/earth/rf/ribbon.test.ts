import { describe, expect, it } from 'vitest'
import { buildRibbon } from './ribbon'

describe('buildRibbon', () => {
  const track = Array.from({ length: 6 }, (_, i) => ({ lat: -10 - i * 3, lon: 28 }))
  it('makes two vertices per track point on the sphere surface and two triangles per segment', () => {
    const r = buildRibbon(track, 2800)
    expect(r.positions.length).toBe(6 * 2 * 3)
    expect(r.index.length).toBe(5 * 6)
    for (let i = 0; i < 12; i++) expect(Math.hypot(r.positions[i * 3], r.positions[i * 3 + 1], r.positions[i * 3 + 2])).toBeCloseTo(1.003, 4)
  })
  it('spans about the requested swath width', () => {
    const r = buildRibbon(track, 2800)
    const w = Math.hypot(r.positions[0] - r.positions[3], r.positions[1] - r.positions[4], r.positions[2] - r.positions[5]) * 6371
    expect(w).toBeGreaterThan(2600)
    expect(w).toBeLessThan(2900) // chord is slightly shorter than the arc
  })
  it('runs v from 0 to 1 along the track', () => {
    const r = buildRibbon(track, 2800)
    expect(r.uvs[1]).toBe(0)
    expect(r.uvs[r.uvs.length - 1]).toBe(1)
  })
})
