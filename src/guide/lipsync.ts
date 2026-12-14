// Lip sync and idle animation maths. Pure functions, no browser APIs, so they are unit-tested.

/** Root-mean-square of a block of samples in -1..1. */
export function rms(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0
  let s = 0
  for (let i = 0; i < samples.length; i++) s += samples[i] * samples[i]
  return Math.sqrt(s / samples.length)
}

/** Map loudness to a 0..1 mouth opening: noise gate, then a gentle curve. */
export function openingFromRms(level: number, gate = 0.01, gain = 6): number {
  const x = (level - gate) * gain
  return x <= 0 ? 0 : Math.min(1, Math.sqrt(x))
}

/** Fast-open / slow-close smoothing. dt in seconds. */
export function smoothMouth(prev: number, target: number, dt: number, attack = 0.04, release = 0.16): number {
  const tau = target > prev ? attack : release
  return prev + (target - prev) * (1 - Math.exp(-dt / tau))
}

export interface MouthWeights {
  jawOpen: number
  viseme_aa: number
  mouthOpen: number
}

export function mouthWeights(open: number): MouthWeights {
  const o = Math.max(0, Math.min(1, open))
  return { jawOpen: o, viseme_aa: o * 0.8, mouthOpen: o }
}

/** 0..1 eyelid closure: one blink of `dur` seconds every `period` seconds. */
export function blinkValue(t: number, period = 4, dur = 0.16): number {
  const phase = ((t % period) + period) % period
  return phase < dur ? Math.sin((Math.PI * phase) / dur) : 0
}

/** Small slow head motion in radians. */
export function idleSway(t: number): { yaw: number; pitch: number; roll: number } {
  return { yaw: Math.sin(t * 0.5) * 0.06, pitch: Math.sin(t * 0.37 + 1) * 0.03, roll: Math.sin(t * 0.23 + 2) * 0.02 }
}
