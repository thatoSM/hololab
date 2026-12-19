import { describe, expect, test } from 'vitest'
import { AutoTrigger, capRecords, FpsTracker, formatReport, PERF, shouldRender, summarize } from './perf'

describe('capRecords', () => {
  const xs = Array.from({ length: 9000 }, (_, i) => i)
  test('returns the same list when under the cap', () => {
    expect(capRecords(xs, 9000)).toBe(xs)
    expect(capRecords(xs, 20000)).toBe(xs)
  })
  test('thins evenly to the cap with no duplicates', () => {
    const out = capRecords(xs, PERF.starlinkCap)
    expect(out).toHaveLength(PERF.starlinkCap)
    expect(new Set(out).size).toBe(PERF.starlinkCap)
    expect(out[0]).toBe(0)
    expect(out[out.length - 1]).toBeGreaterThan(8900)
  })
  test('zero cap gives nothing', () => expect(capRecords(xs, 0)).toEqual([]))
})

describe('FpsTracker', () => {
  test('measures 60 fps', () => {
    const t = new FpsTracker(1000)
    for (let i = 0; i <= 120; i++) t.frame(i * (1000 / 60))
    expect(t.fps()).toBeCloseTo(60, 0)
  })
  test('measures 20 fps and 0 before data', () => {
    const t = new FpsTracker(1000)
    expect(t.fps()).toBe(0)
    for (let i = 0; i <= 40; i++) t.frame(i * 50)
    expect(t.fps()).toBeCloseTo(20, 0)
  })
})

describe('AutoTrigger', () => {
  test('engages after 5 consecutive slow readings past warm-up', () => {
    const a = new AutoTrigger()
    const results = [1, 2, 3, 4, 5].map((s) => a.feed(24, 5000 + s * 1000))
    expect(results).toEqual([false, false, false, false, true])
  })
  test('a good reading resets the streak', () => {
    const a = new AutoTrigger()
    for (let i = 0; i < 4; i++) a.feed(20, 6000 + i * 1000)
    expect(a.feed(58, 10_000)).toBe(false)
    expect(a.feed(20, 11_000)).toBe(false)
  })
  test('ignores warm-up and paused readings', () => {
    const a = new AutoTrigger()
    for (let i = 0; i < 10; i++) expect(a.feed(5, i * 300)).toBe(false)
    for (let i = 0; i < 10; i++) expect(a.feed(0, 10_000 + i * 1000)).toBe(false)
  })
  test('exactly 30 fps does not engage', () => {
    const a = new AutoTrigger()
    for (let i = 0; i < 10; i++) expect(a.feed(30, 6000 + i * 1000)).toBe(false)
  })
})

describe('shouldRender', () => {
  test('caps 60 Hz display to 30 fps', () => {
    let last = 0
    let drawn = 0
    for (let t = 0; t <= 1000; t += 1000 / 60) {
      if (shouldRender(last, t, 30)) {
        last = t
        drawn++
      }
    }
    expect(drawn).toBeGreaterThanOrEqual(29)
    expect(drawn).toBeLessThanOrEqual(31)
  })
})

describe('summarize', () => {
  test('null when too few frames', () => expect(summarize([16, 16])).toBeNull())
  test('steady 60 fps', () => {
    const s = summarize(Array(300).fill(1000 / 60))!
    expect(s.avgFps).toBeCloseTo(60, 1)
    expect(s.low1Fps).toBeCloseTo(60, 1)
    expect(s.stutters).toBe(0)
  })
  test('one long frame shows in 1% low, min and stutters', () => {
    const dts = [...Array(199).fill(10), 200]
    const s = summarize(dts)!
    expect(s.minFps).toBeCloseTo(5, 5)
    expect(s.maxFrameMs).toBe(200)
    expect(s.stutters).toBe(1)
    expect(s.low1Fps).toBeCloseTo(1000 / 105, 1) // slowest 2 of 200 frames: (200 + 10) / 2 ms
  })
  test('report names the settings', () => {
    const r = formatReport(summarize(Array(100).fill(20))!, { starlinkShown: 9000, starlinkTotal: 9000, perfMode: false, pixelRatio: 2, gpu: 'Test GPU' })
    expect(r).toContain('Starlink 9000 drawn of 9000')
    expect(r).toContain('Performance mode: off')
    expect(r).toContain('50.0 fps')
  })
})
