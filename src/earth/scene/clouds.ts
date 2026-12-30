import * as THREE from 'three'

/**
 * The relief picture carries height (red), roughness (green) and stock clouds (blue).
 * Returns it unchanged, without clouds, or with the blue channel taken from a recent cloud picture.
 */
export function withClouds(brc: THREE.Texture, clouds: boolean, recent: CanvasImageSource | null): THREE.Texture {
  if (clouds && !recent) return brc
  const img = brc.image as HTMLImageElement
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return brc
  ctx.drawImage(img, 0, 0)
  const out = ctx.getImageData(0, 0, canvas.width, canvas.height)
  let src: Uint8ClampedArray | null = null
  if (clouds && recent) {
    ctx.drawImage(recent, 0, 0, canvas.width, canvas.height)
    src = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  }
  for (let i = 2; i < out.data.length; i += 4) out.data[i] = src ? src[i - 2] : 0
  ctx.putImageData(out, 0, 0)
  const t = new THREE.CanvasTexture(canvas)
  t.anisotropy = brc.anisotropy
  t.wrapS = brc.wrapS
  return t
}
