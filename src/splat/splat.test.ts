import { describe, expect, it } from 'vitest'
import { acceptedExtension, checkFile, checkSplatCount, DEFAULT_BUDGET, pixelRatio, shouldRender } from './budget'
import { BYTES_PER_SPLAT, buildSatelliteSplats, encodeSplat } from './sample'

describe('splat budget', () => {
  it('rejects oversized files and scenes', () => {
    expect(checkFile(10 * 1048576).ok).toBe(true)
    expect(checkFile(DEFAULT_BUDGET.maxFileBytes + 1).ok).toBe(false)
    expect(checkSplatCount(DEFAULT_BUDGET.maxSplats).ok).toBe(true)
    expect(checkSplatCount(DEFAULT_BUDGET.maxSplats + 1).ok).toBe(false)
  })
  it('caps frame rate at 30 fps', () => {
    expect(shouldRender(10, 0, 30)).toBe(false)
    expect(shouldRender(34, 0, 30)).toBe(true)
  })
  it('caps pixel ratio and filters extensions', () => {
    expect(pixelRatio(2)).toBe(1)
    expect(pixelRatio(0)).toBe(1)
    expect(acceptedExtension('a.PLY')).toBe(true)
    expect(acceptedExtension('a.glb')).toBe(false)
  })
})

describe('sample scene', () => {
  it('encodes 32 bytes per splat, deterministic and small', () => {
    const s = buildSatelliteSplats()
    const bytes = encodeSplat(s)
    expect(bytes.length).toBe(s.length * BYTES_PER_SPLAT)
    expect(bytes.length).toBeLessThan(2 * 1048576)
    expect(s.length).toBeLessThan(DEFAULT_BUDGET.maxSplats)
    expect(encodeSplat(buildSatelliteSplats())).toEqual(bytes)
  })
})
