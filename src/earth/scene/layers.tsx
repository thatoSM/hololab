import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Line } from '@react-three/drei'
import { PointCloud, type FillFn } from './PointCloud'
import { ecefToScene, latLonToScene } from '../geo'
import { STALE_AFTER } from '../freshness'
import { orbitPath, type Sat } from '../sat/propagate'
import { SatWorkerClient } from '../sat/workerClient'
import type { GpRecord } from '../data/celestrak'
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

export function SatLayer({ records, color, cacheStale, getTime, lowData, selected, onPick }: PickProps & { records: GpRecord[]; color: string; cacheStale: boolean; getTime: () => number; lowData: boolean }) {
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
      size[i] = i === selected ? 9 : lowData ? 3 : 3.5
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
