import { describe, expect, it } from 'vitest'
import { ageMs, formatAge, formatKm } from './freshness'

describe('freshness', () => {
  it('formats ages', () => {
    expect(formatAge(null)).toBe('unknown')
    expect(formatAge(30_000)).toBe('30s ago')
    expect(formatAge(5 * 60_000)).toBe('5 min ago')
    expect(formatAge(3 * 3600_000)).toBe('3 h ago')
    expect(formatAge(3 * 86400_000)).toBe('3 d ago')
    expect(formatAge(40 * 3600_000)).toBe('40 h ago')
  })
  it('computes age without going negative', () => {
    expect(ageMs(1000, 500)).toBe(0)
    expect(ageMs(null, 500)).toBeNull()
  })
  it('formats km', () => {
    expect(formatKm(0.25)).toBe('250 m')
    expect(formatKm(4.26)).toBe('4.3 km')
    expect(formatKm(42.4)).toBe('42 km')
  })
})
