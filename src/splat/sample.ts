/** Procedural sample scene in the antimatter15 .splat format (32 bytes per splat), original work, MIT with the repo. */
export const BYTES_PER_SPLAT = 32

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Splat { p: [number, number, number]; s: number; c: [number, number, number] }

/** A small stylised satellite: gold body, two blue solar wings, a dish and an antenna. */
export function buildSatelliteSplats(seed = 7): Splat[] {
  const r = rng(seed)
  const out: Splat[] = []
  const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, n: number, s: number, col: (i: number) => [number, number, number]) => {
    for (let i = 0; i < n; i++) out.push({ p: [cx + (r() * 2 - 1) * hx, cy + (r() * 2 - 1) * hy, cz + (r() * 2 - 1) * hz], s, c: col(i) })
  }
  box(0, 0, 0, 0.5, 0.5, 0.6, 9000, 0.022, () => { const g = 0.75 + r() * 0.25; return [g, g * 0.78, 0.2] })
  for (const side of [-1, 1]) {
    box(side * 2.1, 0, 0, 1.4, 0.02, 0.6, 14000, 0.02, (i) => {
      const cell = Math.floor(i % 7) === 0 ? 0.35 : 0.1
      return [cell * 0.4, 0.2 + cell, 0.55 + cell]
    })
    box(side * 0.9, 0, 0, 0.4, 0.03, 0.03, 600, 0.02, () => [0.6, 0.6, 0.65])
  }
  for (let i = 0; i < 6000; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.55
    out.push({ p: [Math.cos(a) * d, 0.75 + d * d * 0.8, Math.sin(a) * d - 0.1], s: 0.02, c: [0.85, 0.87, 0.9] })
  }
  for (let i = 0; i < 500; i++) out.push({ p: [0, 0.5 + r() * 0.7, 0], s: 0.018, c: [0.8, 0.8, 0.85] })
  return out
}

export function encodeSplat(splats: Splat[]): Uint8Array {
  const buf = new ArrayBuffer(splats.length * BYTES_PER_SPLAT)
  const dv = new DataView(buf)
  const u8 = new Uint8Array(buf)
  splats.forEach((sp, i) => {
    const o = i * BYTES_PER_SPLAT
    dv.setFloat32(o, sp.p[0], true); dv.setFloat32(o + 4, -sp.p[1], true); dv.setFloat32(o + 8, sp.p[2], true)
    for (let k = 0; k < 3; k++) dv.setFloat32(o + 12 + k * 4, sp.s, true)
    u8[o + 24] = Math.round(Math.min(1, sp.c[0]) * 255)
    u8[o + 25] = Math.round(Math.min(1, sp.c[1]) * 255)
    u8[o + 26] = Math.round(Math.min(1, sp.c[2]) * 255)
    u8[o + 27] = 235
    u8[o + 28] = 255; u8[o + 29] = 128; u8[o + 30] = 128; u8[o + 31] = 128 // identity quaternion (w,x,y,z)
  })
  return u8
}
