import { describe, expect, it } from 'vitest'
import { describeGain, parseMeta } from './meta'

const good = {
  title: 't', method: 'm', fps: 30, frames: 180, bandHz: [1.5, 2.5], alpha: 20, synthetic: true,
  licence: 'CC0 1.0', source: 's', errorNote: 'n', tipAmpInPx: 0.1, tipAmpOutPx: 1.5, measuredGain: 15,
}

describe('parseMeta', () => {
  it('accepts a full record', () => {
    expect(parseMeta(good)?.measuredGain).toBe(15)
  })
  it('rejects missing or mistyped fields', () => {
    expect(parseMeta(null)).toBeNull()
    expect(parseMeta({ ...good, bandHz: [1] })).toBeNull()
    expect(parseMeta({ ...good, alpha: '20' })).toBeNull()
    expect(parseMeta({ ...good, licence: '' })).toBeNull()
  })
  it('drops non-numeric optional measurements', () => {
    expect(parseMeta({ ...good, measuredGain: 'x' })?.measuredGain).toBeUndefined()
  })
})

describe('describeGain', () => {
  it('reports measured gain next to requested alpha', () => {
    const m = parseMeta(good)!
    expect(describeGain(m)).toContain('x15.0 measured')
    expect(describeGain(m)).toContain('alpha 20')
  })
  it('claims nothing without ground truth', () => {
    const m = parseMeta({ ...good, tipAmpInPx: undefined, tipAmpOutPx: undefined, measuredGain: undefined })!
    expect(describeGain(m)).toContain('no gain is claimed')
  })
})
