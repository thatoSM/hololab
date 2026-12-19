// Frame-rate monitoring and performance-mode rules. Pure logic, no React or three.js, so it is unit-testable.

/** Performance mode settings. Chosen for a GTX 1660 SUPER class GPU (6 GB) and integrated GPUs. */
export const PERF = {
  /** Max Starlink points drawn (a full catalogue is roughly 9000). Thinned evenly, not truncated. */
  starlinkCap: 2500,
  /** Multiplier on satellite point size (selected object keeps its size). */
  pointScale: 0.6,
  /** Frame-rate cap while performance mode is on. */
  fpsCap: 30,
  /** Pixel ratio while performance mode is on. */
  dpr: 1,
  /** Auto-on: engage if fps stays below this ... */
  autoBelowFps: 30,
  /** ... for this many consecutive one-second readings ... */
  autoReadings: 5,
  /** ... ignoring the first part of the session (shader compile, texture decode). */
  warmupMs: 4000,
} as const

/** Evenly thins a list to at most `cap` items (every k-th), so the sky stays uniformly populated. */
export function capRecords<T>(items: readonly T[], cap: number): readonly T[] {
  if (cap <= 0) return []
  if (items.length <= cap) return items
  const out: T[] = []
  for (let i = 0; i < cap; i++) out.push(items[Math.floor((i * items.length) / cap)])
  return out
}

/** Rolling fps over a time window, from frame timestamps (ms). */
export class FpsTracker {
  private t: number[] = []
  constructor(private windowMs = 1000) {}
  frame(nowMs: number) {
    this.t.push(nowMs)
    const cutoff = nowMs - this.windowMs
    let k = 0
    while (k < this.t.length - 2 && this.t[k] < cutoff) k++
    if (k > 0) this.t.splice(0, k)
  }
  /** Frames per second over the window; 0 until two frames have been seen. */
  fps(): number {
    if (this.t.length < 2) return 0
    const span = this.t[this.t.length - 1] - this.t[0]
    return span > 0 ? ((this.t.length - 1) * 1000) / span : 0
  }
  reset() {
    this.t = []
  }
}

/**
 * Decides when to switch performance mode on by itself. Feed it one fps reading per second.
 * Engages after `needed` consecutive readings below the threshold, after the warm-up period.
 * Readings of 0 (paused or hidden tab, no frames) are ignored and break the streak.
 */
export class AutoTrigger {
  private streak = 0
  constructor(
    private threshold: number = PERF.autoBelowFps,
    private needed: number = PERF.autoReadings,
    private warmupMs: number = PERF.warmupMs,
  ) {}
  feed(fps: number, sinceStartMs: number): boolean {
    if (sinceStartMs < this.warmupMs || fps <= 0) {
      this.streak = 0
      return false
    }
    this.streak = fps < this.threshold ? this.streak + 1 : 0
    return this.streak >= this.needed
  }
  reset() {
    this.streak = 0
  }
}

/** True when a frame should be rendered under a fps cap. A 2 ms slack stops 30 fps drifting to 28 on 60 Hz displays. */
export function shouldRender(lastMs: number, nowMs: number, fpsCap: number): boolean {
  return nowMs - lastMs >= 1000 / fpsCap - 2
}

export interface FrameSummary {
  frames: number
  seconds: number
  avgFps: number
  /** Average of the slowest 1 % of frames, as fps ("1 % low"). */
  low1Fps: number
  minFps: number
  maxFrameMs: number
  /** Frames longer than 50 ms (visible stutter). */
  stutters: number
}

/** Summarises frame durations (ms). Returns null if there are too few frames to mean anything. */
export function summarize(dts: readonly number[]): FrameSummary | null {
  if (dts.length < 10) return null
  const total = dts.reduce((a, b) => a + b, 0)
  const sorted = [...dts].sort((a, b) => b - a)
  const n = Math.max(1, Math.ceil(sorted.length * 0.01))
  const worst = sorted.slice(0, n)
  const worstAvg = worst.reduce((a, b) => a + b, 0) / n
  return {
    frames: dts.length,
    seconds: total / 1000,
    avgFps: (dts.length * 1000) / total,
    low1Fps: 1000 / worstAvg,
    minFps: 1000 / sorted[0],
    maxFrameMs: sorted[0],
    stutters: dts.filter((d) => d > 50).length,
  }
}

export interface RunContext {
  starlinkShown: number
  starlinkTotal: number
  perfMode: boolean
  pixelRatio: number
  gpu: string
}

export function formatReport(s: FrameSummary, c: RunContext): string {
  return [
    `HoloLab frame test`,
    `Satellites: Starlink ${c.starlinkShown} drawn of ${c.starlinkTotal} loaded`,
    `Performance mode: ${c.perfMode ? 'ON' : 'off'} · pixel ratio ${c.pixelRatio}`,
    `GPU: ${c.gpu}`,
    `Duration: ${s.seconds.toFixed(1)} s · ${s.frames} frames`,
    `Average: ${s.avgFps.toFixed(1)} fps · 1% low: ${s.low1Fps.toFixed(1)} fps · min: ${s.minFps.toFixed(1)} fps`,
    `Worst frame: ${s.maxFrameMs.toFixed(0)} ms · stutters over 50 ms: ${s.stutters}`,
  ].join('\n')
}

export interface PerfSnapshot {
  fps: number
  frameMs: number
  /** Seconds elapsed in a running recording, or null. */
  recording: number | null
  report: string | null
}

/** Tiny external store so a 2 Hz fps readout does not re-render the whole app. */
export class PerfStore {
  private snap: PerfSnapshot = { fps: 0, frameMs: 0, recording: null, report: null }
  private subs = new Set<() => void>()
  private recDts: number[] = []
  private recStart = 0
  private recMs = 0
  private lastFrame = 0
  private ctx: (() => RunContext) | null = null
  private tracker = new FpsTracker(1000)
  private lastPublish = 0

  subscribe = (fn: () => void) => {
    this.subs.add(fn)
    return () => void this.subs.delete(fn)
  }
  getSnapshot = () => this.snap
  setContext(fn: () => RunContext) {
    this.ctx = fn
  }
  private set(patch: Partial<PerfSnapshot>) {
    this.snap = { ...this.snap, ...patch }
    this.subs.forEach((f) => f())
  }
  /** Call once per rendered frame with performance.now(). Returns the current one-second fps. */
  frame(nowMs: number): number {
    const dt = this.lastFrame ? nowMs - this.lastFrame : 0
    this.lastFrame = nowMs
    this.tracker.frame(nowMs)
    const fps = this.tracker.fps()
    if (this.recMs && dt > 0) {
      this.recDts.push(dt)
      if (nowMs - this.recStart >= this.recMs) this.finish()
    }
    if (nowMs - this.lastPublish >= 500) {
      this.lastPublish = nowMs
      this.set({ fps, frameMs: dt, recording: this.recMs ? (nowMs - this.recStart) / 1000 : null })
    }
    return fps
  }
  /** Frames stop while the tab is hidden; forget the gap so it is not counted as one giant frame. */
  resetClock() {
    this.lastFrame = 0
    this.tracker.reset()
  }
  start(durationMs = 30_000) {
    this.recDts = []
    this.recStart = performance.now()
    this.recMs = durationMs
    this.set({ recording: 0, report: null })
  }
  cancel() {
    this.recMs = 0
    this.set({ recording: null })
  }
  private finish() {
    this.recMs = 0
    const s = summarize(this.recDts)
    const c = this.ctx?.()
    this.set({ recording: null, report: s && c ? formatReport(s, c) : 'Not enough frames recorded. Keep this tab visible during the test.' })
  }
}
