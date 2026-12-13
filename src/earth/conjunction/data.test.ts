import { describe, expect, it } from 'vitest'
import { objectRecord } from './data'
import { GP_FIELDS } from '../data/celestrak'

describe('conjunction data', () => {
  it('rebuilds a record from a compact row', () => {
    const row = ['X', 7, '2024-05-01T12:00:00', 15.5, 0.0005, 51.6, 1, 2, 3, 0, 0, 0, 1, 1]
    const r = objectRecord({ name: 'X', norad: 7, row }, [...GP_FIELDS])!
    expect(r.norad).toBe(7)
    expect(r.omm.INCLINATION).toBe(51.6)
  })
})
