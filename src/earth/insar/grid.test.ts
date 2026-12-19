import { describe, expect, it } from 'vitest'
import { buildGrid, colorFor, decodeGrid, encodeGrid, insarFreshness, MM_PER_RAD, NODATA, valueAt, type InsarFile } from './grid'

describe('buildGrid', () => {
  it('converts phase to mm with the LiCSBAS sign (positive phase = away = negative mm), masks low coherence, references to the median', () => {
    const width = 4, height = 2
    const unw = [1, 1, 2, 2, 1, 1, 2, 2]
    const cc = new Array(8).fill(255)
    const g = buildGrid({ unw, cc, width, height, factor: 2, minCoherence: 0.3, minValid: 0.5 })
    expect(g.cols).toBe(2)
    expect(g.rows).toBe(1)
    // cells: -1*MM_PER_RAD and -2*MM_PER_RAD; the median of two takes the upper one, so the reference is -1*MM_PER_RAD
    expect(g.referenceMm).toBeCloseTo(-MM_PER_RAD, 6)
    expect(g.values[0]).toBe(0)
    expect(g.values[1]).toBe(Math.round(-MM_PER_RAD))
  })
  it('drops zero phase, NaN and incoherent pixels, and blocks with too few valid pixels', () => {
    const unw = [1, 0, NaN, 1]
    const cc = [255, 255, 255, 10] // last pixel below 0.3
    const g = buildGrid({ unw, cc, width: 2, height: 2, factor: 2, minCoherence: 0.3, minValid: 0.5 })
    expect(g.values[0]).toBe(NODATA) // only 1 of 4 valid
    expect(g.validFraction).toBe(0)
  })
})

describe('encoding and lookup', () => {
  it('round-trips int16 values through base64', () => {
    const v = Int16Array.from([0, -5, 44, NODATA, 32767])
    expect(Array.from(decodeGrid(encodeGrid(v), 5, 1))).toEqual(Array.from(v))
  })
  const file = { bbox: { west: 10, north: 0, east: 12, south: -2 }, cols: 2, rows: 2, stepDeg: 1 } as InsarFile
  const values = Int16Array.from([1, 2, NODATA, 4])
  it('looks up a cell, north row first', () => {
    expect(valueAt(file, values, -0.5, 10.5)).toBe(1)
    expect(valueAt(file, values, -0.5, 11.5)).toBe(2)
    expect(valueAt(file, values, -1.5, 11.5)).toBe(4)
  })
  it('returns null for masked cells and outside the grid', () => {
    expect(valueAt(file, values, -1.5, 10.5)).toBeNull()
    expect(valueAt(file, values, 5, 10.5)).toBeNull()
  })
})

describe('colour and freshness', () => {
  it('is neutral at 0 and saturates at the limit', () => {
    expect(colorFor(0)).toEqual([235, 235, 255])
    expect(colorFor(1000)).toEqual([30, 140, 255])
    expect(colorFor(-1000)[0]).toBe(255)
  })
  it('measures age from the second acquisition and flags old data as stale', () => {
    const f = { secondaryDate: '2017-05-30', errorMm: 10, errorBasis: 'x' } as InsarFile
    const r = insarFreshness(f, Date.parse('2026-12-19'))
    expect(r.stale).toBe(true)
    expect(r.dataTime).toBe(Date.parse('2017-05-30'))
    expect(insarFreshness(f, Date.parse('2017-06-10')).stale).toBe(false)
  })
})
