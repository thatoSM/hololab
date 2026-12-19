import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { latLonToScene } from '../geo'
import { colorFor, NODATA, type InsarFile } from './grid'

const SUBDIV = 32

/** LOS-displacement grid draped over its bounding box as a texture. Masked (incoherent) cells are transparent. */
export function InsarLayer({ file, values, dim }: { file: InsarFile; values: Int16Array; dim: boolean }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = file.cols
    c.height = file.rows
    const ctx = c.getContext('2d')!
    const img = ctx.createImageData(file.cols, file.rows)
    for (let i = 0; i < values.length; i++) {
      const v = values[i]
      if (v === NODATA) continue
      const [r, g, b] = colorFor(v)
      img.data.set([r, g, b, 255], i * 4)
    }
    ctx.putImageData(img, 0, 0)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.magFilter = THREE.NearestFilter
    return t
  }, [file, values])
  const geom = useMemo(() => {
    const { west, east, north, south } = file.bbox
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= SUBDIV; i++) {
      for (let j = 0; j <= SUBDIV; j++) {
        const lat = north + ((south - north) * i) / SUBDIV
        const lon = west + ((east - west) * j) / SUBDIV
        pos.push(...latLonToScene(lat, lon, 1.2))
        uv.push(j / SUBDIV, 1 - i / SUBDIV)
      }
    }
    for (let i = 0; i < SUBDIV; i++) {
      for (let j = 0; j < SUBDIV; j++) {
        const a = i * (SUBDIV + 1) + j
        const b = a + 1
        const c = a + SUBDIV + 1
        idx.push(a, c, b, b, c, a + SUBDIV + 2)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    return g
  }, [file])
  useEffect(() => () => tex.dispose(), [tex])
  useEffect(() => () => geom.dispose(), [geom])
  return (
    <mesh geometry={geom} renderOrder={2}>
      <meshBasicMaterial map={tex} transparent opacity={dim ? 0.75 : 0.9} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}
