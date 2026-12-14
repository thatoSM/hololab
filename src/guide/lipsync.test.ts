import { describe, expect, it } from 'vitest'
import { blinkValue, idleSway, mouthWeights, openingFromRms, rms, smoothMouth } from './lipsync'

describe('lipsync', () => {
  it('rms of silence is 0 and of a full-scale square wave is 1', () => {
    expect(rms([0, 0, 0])).toBe(0)
    expect(rms([1, -1, 1, -1])).toBeCloseTo(1)
    expect(rms([])).toBe(0)
  })
  it('gates noise and clamps loud input', () => {
    expect(openingFromRms(0.005)).toBe(0)
    expect(openingFromRms(0.5)).toBe(1)
    expect(openingFromRms(0.05)).toBeGreaterThan(0)
  })
  it('opens faster than it closes', () => {
    const up = smoothMouth(0, 1, 0.016)
    const down = 1 - smoothMouth(1, 0, 0.016)
    expect(up).toBeGreaterThan(down)
    expect(smoothMouth(0, 1, 10)).toBeCloseTo(1)
  })
  it('maps opening to blendshape weights within 0..1', () => {
    expect(mouthWeights(2)).toEqual({ jawOpen: 1, viseme_aa: 0.8, mouthOpen: 1 })
    expect(mouthWeights(-1).jawOpen).toBe(0)
  })
  it('blinks once per period', () => {
    expect(blinkValue(0.08)).toBeCloseTo(1)
    expect(blinkValue(2)).toBe(0)
    expect(blinkValue(4.08)).toBeCloseTo(1)
  })
  it('keeps sway small', () => {
    for (let t = 0; t < 60; t += 3) expect(Math.abs(idleSway(t).yaw)).toBeLessThanOrEqual(0.06)
  })
})
