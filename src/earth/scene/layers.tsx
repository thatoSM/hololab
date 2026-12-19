import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Line } from '@react-three/drei'
import { PointCloud, type FillFn } from './PointCloud'
import { ecefToScene, latLonToScene } from '../geo'
import { STALE_AFTER } from '../freshness'
import { ecefAt, orbitPath, type Sat } from '../sat/propagate'
import { gstime } from '../sat/satellite'
import { SatWorkerClient } from '../sat/workerClient'
import type { GpRecord } from '../data/celestrak'
import { buildRibbon } from '../rf/ribbon'
import type { PassImage } from '../rf/data'
import { CELL_DEG, type Cell } from '../data/coverage'
import { deadReckon, type Flight } from '../data/opensky'
import type { Quake } from '../data/usgs'

const GREY = new THREE.Color('#5a6670')
const WHITE = new THREE.Color('#ffffff')

function setColor(col: Float32Array, i: number, c: THREE.Color) {
  col[i * 3] = c.r
  col[i * 3 + 1] = c.g
  col[i * 3 + 2] = c.b
}

interface PickProps {
  selected: number | null
  onPick: (i: number) => void
}

export function SatLayer({ records, color, cacheStale, getTime, lowData, pointScale = 1, selected, onPick }: PickProps & { records: readonly GpRecord[]; color: string; cacheStale: boolean; getTime: () => number; lowData: boolean; pointScale?: number }) {
  const base = useMemo(() => new THREE.Color(color), [color])
  const [client, setClient] = useState<SatWorkerClient | null>(null)
  useEffect(() => {
    const c = new SatWorkerClient(records)
    setClient(c)
    return () => c.dispose()
  }, [records])

  const fill: FillFn = (pos, col, size) => {
    const t = getTime()
    if (client) {
      client.request(t)
      if (client.latest && client.latest.length === pos.length) pos.set(client.latest)
    }
    for (let i = 0; i < records.length; i++) {
      const stale = cacheStale || Math.abs(t - records[i].epochMs) > STALE_AFTER.satEpoch
      setColor(col, i, i === selected ? WHITE : stale ? GREY : base)
      size[i] = i === selected ? 9 : records.length < 100 ? 6 : (lowData ? 3 : 3.5) * pointScale
    }
  }
  // Positions come from a Web Worker (SGP4 for the whole group off the main thread), drawn as one point-sprite draw call.
  return <PointCloud count={records.length} fill={fill} intervalMs={lowData ? 1000 : 250} version={[records, selected, cacheStale, base, client]} onPick={onPick} />
}

export function OrbitPath({ sat, atMs }: { sat: Sat; atMs: number }) {
  // Re-sample once a minute of simulated time; the Earth-fixed path shifts slowly.
  const minute = Math.floor(atMs / 60_000)
  const pts = useMemo(
    () => orbitPath(sat, new Date(minute * 60_000), 120).map((p) => new THREE.Vector3(...ecefToScene(p.x, p.y, p.z))),
    [sat, minute],
  )
  if (pts.length < 2) return null
  return <Line points={pts} color="#ffffff" lineWidth={1} transparent opacity={0.6} />
}

export function FlightLayer({ flights, feedStale, getTime, selected, onPick }: PickProps & { flights: Flight[]; feedStale: boolean; getTime: () => number }) {
  const amber = useMemo(() => new THREE.Color('#ffb000'), [])
  const fill: FillFn = (pos, col, size) => {
    const t = getTime()
    for (let i = 0; i < flights.length; i++) {
      const f = flights[i]
      const r = deadReckon(f, t)
      const p = latLonToScene(r.lat, r.lon, (f.altM ?? 0) / 1000)
      pos[i * 3] = p[0]
      pos[i * 3 + 1] = p[1]
      pos[i * 3 + 2] = p[2]
      const stale = feedStale || t - f.posTimeMs > STALE_AFTER.flights
      setColor(col, i, i === selected ? WHITE : stale || f.onGround ? GREY : amber)
      size[i] = i === selected ? 9 : 4
    }
  }
  return <PointCloud count={flights.length} fill={fill} intervalMs={1000} version={[flights, selected, feedStale]} onPick={onPick} />
}

export function QuakeLayer({ quakes, feedStale, selected, onPick }: PickProps & { quakes: Quake[]; feedStale: boolean }) {
  const red = useMemo(() => new THREE.Color('#ff3b5c'), [])
  const fill: FillFn = (pos, col, size) => {
    for (let i = 0; i < quakes.length; i++) {
      const q = quakes[i]
      const p = latLonToScene(q.lat, q.lon, 0)
      pos[i * 3] = p[0]
      pos[i * 3 + 1] = p[1]
      pos[i * 3 + 2] = p[2]
      setColor(col, i, i === selected ? WHITE : feedStale ? GREY : red)
      size[i] = Math.max(5, (q.mag - 1) * 4.5)
    }
  }
  return <PointCloud count={quakes.length} fill={fill} intervalMs={60_000} version={[quakes, selected, feedStale]} onPick={onPick} />
}

const corner = (lat: number, lon: number) => new THREE.Vector3(...latLonToScene(lat, lon, 0.5))

/** Translucent amber tiles over cells with no flight reports yet, plus the outline of the OpenSky query box. */
export function CoverageLayer({ gaps, bbox }: { gaps: Cell[]; bbox: { lamin: number; lomin: number; lamax: number; lomax: number } }) {
  const geom = useMemo(() => {
    const pos: number[] = []
    for (const c of gaps) {
      // Split each 2 deg cell into 4 so the tiles follow the curvature.
      const h = CELL_DEG / 2
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          const a = corner(c.lat + i * h, c.lon + j * h)
          const b = corner(c.lat + i * h, c.lon + (j + 1) * h)
          const d = corner(c.lat + (i + 1) * h, c.lon + j * h)
          const e = corner(c.lat + (i + 1) * h, c.lon + (j + 1) * h)
          pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z, b.x, b.y, b.z, e.x, e.y, e.z, d.x, d.y, d.z)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [gaps])
  useEffect(() => () => geom.dispose(), [geom])
  const outline = useMemo(() => {
    const pts: THREE.Vector3[] = []
    const step = 1
    for (let lon = bbox.lomin; lon <= bbox.lomax; lon += step) pts.push(corner(bbox.lamin, lon))
    for (let lat = bbox.lamin; lat <= bbox.lamax; lat += step) pts.push(corner(lat, bbox.lomax))
    for (let lon = bbox.lomax; lon >= bbox.lomin; lon -= step) pts.push(corner(bbox.lamax, lon))
    for (let lat = bbox.lamax; lat >= bbox.lamin; lat -= step) pts.push(corner(lat, bbox.lomin))
    return pts
  }, [bbox])
  return (
    <group>
      <mesh geometry={geom} renderOrder={1}>
        <meshBasicMaterial color="#ff8a00" transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Line points={outline} color="#ff8a00" lineWidth={1} transparent opacity={0.5} dashed dashSize={0.02} gapSize={0.015} />
    </group>
  )
}

/** The two objects of the selected close approach, drawn in red at the simulated time. */
export function ConjunctionLayer({ a, b, getTime }: { a: Sat; b: Sat; getTime: () => number }) {
  const red = useMemo(() => new THREE.Color('#ff2d2d'), [])
  const fill: FillFn = (pos, col, size) => {
    const d = new Date(getTime())
    const gmst = gstime(d)
    ;[a, b].forEach((s, i) => {
      const e = ecefAt(s, d, gmst)
      const p = e ? ecefToScene(e.x, e.y, e.z) : [0, 0, 0]
      pos.set(p, i * 3)
      setColor(col, i, red)
      size[i] = 14
    })
  }
  return <PointCloud count={2} fill={fill} intervalMs={250} version={[a, b]} />
}

/** A decoded weather-satellite image draped as a strip along its ground track (approximate, unprojected). */
export function PassImageLayer({ image, base, dim }: { image: PassImage; base: string; dim: boolean }) {
  const [tex, setTex] = useState<THREE.Texture | null>(null)
  useEffect(() => {
    let alive = true
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    loader.load(`${base}/${image.file}`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      if (alive) setTex(t)
    })
    return () => {
      alive = false
    }
  }, [image.file, base])
  const geom = useMemo(() => {
    const r = buildRibbon(image.track, image.swathKm)
    const uvs = new Float32Array(r.uvs)
    for (let i = 0; i < uvs.length; i += 2) {
      if (image.flipU) uvs[i] = 1 - uvs[i]
      // Image row 0 is the first scan line, which sits at the top of the texture (v = 1 in three.js).
      uvs[i + 1] = image.flipV ? uvs[i + 1] : 1 - uvs[i + 1]
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(r.positions, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    g.setIndex(r.index)
    return g
  }, [image])
  useEffect(() => () => geom.dispose(), [geom])
  if (!tex) return null
  return (
    <mesh geometry={geom} renderOrder={2}>
      <meshBasicMaterial map={tex} transparent opacity={dim ? 0.35 : 0.85} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}
