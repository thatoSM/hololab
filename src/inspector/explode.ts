import type { Vec3 } from './types'

/** Smoothstep easing so parts accelerate and settle rather than moving linearly. */
export function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/** Position of a part at explode amount t (0 = assembled, 1 = fully exploded). */
export function explodedPosition(rest: Vec3, offset: Vec3, t: number): Vec3 {
  const e = ease(t)
  return [rest[0] + offset[0] * e, rest[1] + offset[1] * e, rest[2] + offset[2] * e]
}

/** Move `current` toward `target` at a frame-rate independent rate. */
export function approach(current: number, target: number, dt: number, rate = 4): number {
  const k = 1 - Math.exp(-rate * dt)
  return current + (target - current) * k
}
