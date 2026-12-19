// Generates the PWA icons (no dependencies): node scripts/make-icons.mjs
// Dark tile, neon cyan globe ring with a meridian and equator. Output goes to public/icons/.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}

function png(size, scale) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  const cx = size / 2
  const R = (size / 2) * scale
  const w = Math.max(1.2, size / 48) // line half-width
  const cover = (d, half) => Math.max(0, Math.min(1, half + 0.5 - d)) // 1px antialias
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cx
      const r = Math.hypot(dx, dy)
      let a = cover(Math.abs(r - R), w) // outer ring
      a = Math.max(a, cover(Math.abs(r - R * 0.55), w * 0.6) * (r < R ? 0.5 : 0)) // inner ellipse stand-in
      if (r < R) {
        a = Math.max(a, cover(Math.abs(dx), w * 0.7) * 0.6) // meridian
        a = Math.max(a, cover(Math.abs(dy), w * 0.7) * 0.6) // equator
      }
      const glow = Math.max(0, 1 - Math.abs(r - R) / (size * 0.08)) * 0.25
      const bg = [2, 6, 13]
      const fg = [0, 229, 255]
      const t = Math.min(1, a + glow)
      const o = y * (size * 4 + 1) + 1 + x * 4
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(bg[i] + (fg[i] - bg[i]) * t)
      raw[o + 3] = 255
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

mkdirSync('public/icons', { recursive: true })
const out = [
  ['icon-192.png', 192, 0.8],
  ['icon-512.png', 512, 0.8],
  ['icon-maskable-512.png', 512, 0.55], // inside the 80 % safe zone
  ['apple-touch-icon.png', 180, 0.7],
]
for (const [name, size, scale] of out) writeFileSync(`public/icons/${name}`, png(size, scale))
console.log('wrote', out.map((o) => o[0]).join(', '))
