import * as THREE from 'three'

/** Date of the clouds baked into public/earth/brc_*.jpg (printed by scripts/build-earth-textures.py). */
export const STORED_CLOUD_DATE = '2026-12-29'

/** How much whiter a satellite picture is than the cloud-free one, 0..255. Same rule as the build script. */
export function cloudAmount(seen: number, cloudFree: number): number {
  return Math.round(Math.min(1, Math.max(0, (seen - cloudFree - 80) / 150)) * 255)
}

/**
 * The relief picture carries height (red), roughness (green) and stored clouds (blue).
 * Returns it unchanged, without clouds, or with the blue channel worked out from a recent satellite picture.
 */
export function withClouds(brc: THREE.Texture, clouds: boolean, recent: CanvasImageSource | null, cloudFree: CanvasImageSource | null): THREE.Texture {
  if (clouds && !(recent && cloudFree)) return brc
  const img = brc.image as HTMLImageElement
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return brc
  const read = (src: CanvasImageSource) => {
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height)
    return ctx.getImageData(0, 0, canvas.width, canvas.height)
  }
  const seen = clouds && recent ? read(recent).data : null
  const base = seen && cloudFree ? read(cloudFree).data : null
  const out = read(img)
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i + 2] = seen && base ? cloudAmount(Math.min(seen[i], seen[i + 1], seen[i + 2]), Math.min(base[i], base[i + 1], base[i + 2])) : 0
  }
  ctx.putImageData(out, 0, 0)
  const t = new THREE.CanvasTexture(canvas)
  t.anisotropy = brc.anisotropy
  t.wrapS = brc.wrapS
  return t
}
