/** GPU budget for the splat viewer, sized for a 6 GB GTX 1660 SUPER-class card. Pure so it can be tested. */
export interface SplatBudget {
  /** Refuse to display scenes with more splats than this. */
  maxSplats: number
  /** Refuse local files bigger than this (bytes) before reading them into memory. */
  maxFileBytes: number
  /** Renderer pixel ratio ceiling. */
  maxPixelRatio: number
  /** Gaussian extent in standard deviations; lower is cheaper. Spark default is sqrt(8). */
  maxStdDev: number
  /** Frame cap. */
  maxFps: number
}

export const DEFAULT_BUDGET: SplatBudget = {
  maxSplats: 1_000_000,
  maxFileBytes: 150 * 1024 * 1024,
  maxPixelRatio: 1,
  maxStdDev: Math.sqrt(5),
  maxFps: 30,
}

export type Verdict = { ok: true } | { ok: false; reason: string }

const mb = (b: number) => `${(b / 1048576).toFixed(0)} MB`

export function checkFile(size: number, b: SplatBudget = DEFAULT_BUDGET): Verdict {
  return size > b.maxFileBytes
    ? { ok: false, reason: `File is ${mb(size)}; the limit is ${mb(b.maxFileBytes)} to protect the GPU and disk.` }
    : { ok: true }
}

export function checkSplatCount(n: number, b: SplatBudget = DEFAULT_BUDGET): Verdict {
  return n > b.maxSplats
    ? { ok: false, reason: `Scene has ${n.toLocaleString()} splats; the limit is ${b.maxSplats.toLocaleString()}.` }
    : { ok: true }
}

/** True when enough time has passed since the last drawn frame to stay under the fps cap. */
export function shouldRender(nowMs: number, lastMs: number, maxFps: number): boolean {
  return nowMs - lastMs >= 1000 / maxFps - 1
}

export function pixelRatio(devicePixelRatio: number, b: SplatBudget = DEFAULT_BUDGET): number {
  return Math.min(devicePixelRatio || 1, b.maxPixelRatio)
}

export function acceptedExtension(name: string): boolean {
  return /\.(ply|spz|splat|ksplat|sog)$/i.test(name)
}
