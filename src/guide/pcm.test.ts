import { describe, expect, it } from 'vitest'
import { base64ToPcm16, floatToPcm16, pcm16ToBase64, pcm16ToFloat } from './pcm'

describe('pcm16', () => {
  it('round trips float samples within 1 LSB', () => {
    const f = new Float32Array([0, 0.5, -0.5, 1, -1, 0.123])
    const back = pcm16ToFloat(floatToPcm16(f))
    f.forEach((v, i) => expect(Math.abs(back[i] - v)).toBeLessThan(1 / 0x7fff + 1e-6))
  })
  it('clips out-of-range input', () => {
    expect(Array.from(floatToPcm16(new Float32Array([2, -2])))).toEqual([32767, -32768])
  })
  it('round trips through base64 exactly', () => {
    const p = new Int16Array([0, 1, -1, 32767, -32768, 1234])
    expect(Array.from(base64ToPcm16(pcm16ToBase64(p)))).toEqual(Array.from(p))
  })
  it('handles large buffers', () => {
    const p = new Int16Array(100_000).map((_, i) => (i * 7) % 30000)
    expect(base64ToPcm16(pcm16ToBase64(p)).length).toBe(p.length)
  })
})
