import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html, OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { Globe } from './scene/Globe'
import { FlightLayer, OrbitPath, QuakeLayer, SatLayer } from './scene/layers'
import { AccuracyCheck, HealthBar, LayerPanel, ObjectHud, TimeBar, type CheckResult, type Chip, type Hud, type LayerRow } from './ui/panels'
import { fetchIssLive, positionErrorKm } from './accuracy'
import { useFlights, useNow, useQuakes, useSatGroup } from './hooks'
import { latLonToScene, OBSERVER } from './geo'
import { sunDirection } from './sun'
import { SAT_GROUPS, gpStale } from './data/celestrak'
import { deadReckon, flightFreshness } from './data/opensky'
import { quakeFreshness } from './data/usgs'
import { formatAge, ageMs } from './freshness'
import { satFreshness, stateAt } from './sat/propagate'
import { PassInfo } from './ui/PassInfo'
import './earth.css'

type Sel = { kind: 'sat'; gid: string; i: number } | { kind: 'flight'; i: number } | { kind: 'quake'; i: number } | null

const fmt = (n: number, d = 2) => n.toFixed(d)
const home = latLonToScene(OBSERVER.lat, OBSERVER.lon)
const startCam = new THREE.Vector3(...home).multiplyScalar(3.4)

export function EarthWatch() {
  const now = useNow(1000)
  const getTime = useCallback(() => Date.now(), [])
  const [on, setOn] = useState<Record<string, boolean>>({ stations: true, starlink: false, weather: false, sa: false, flights: true, quakes: true })
  const [sel, setSel] = useState<Sel>(null)
  const [check, setCheck] = useState<{ result: CheckResult | null; busy: boolean; message: string | null }>({ result: null, busy: false, message: null })

  const quakes = useQuakes(on.quakes)
  const flights = useFlights(on.flights, false)
  const gp = {
    stations: useSatGroup('stations', on.stations),
    starlink: useSatGroup('starlink', on.starlink),
    weather: useSatGroup('weather', on.weather),
    sa: useSatGroup('sa', on.sa),
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSel(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const runCheck = async () => {
    const iss = gp.stations.data.find((s) => s.norad === 25544)
    if (!iss) {
      setCheck({ result: null, busy: false, message: 'Turn on "ISS & stations" and wait for its data first.' })
      return
    }
    setCheck((c) => ({ ...c, busy: true, message: null }))
    try {
      const live = await fetchIssLive()
      const s = stateAt(iss, new Date(live.timestampMs))
      if (!s) throw new Error('Propagation failed')
      const errKm = positionErrorKm({ lat: s.latDeg, lon: s.lonDeg, altKm: s.altKm }, live)
      setCheck({ busy: false, message: null, result: { at: Date.now(), errKm, tleAgeH: (live.timestampMs - iss.epochMs) / 3600_000 } })
    } catch (e) {
      setCheck({ result: null, busy: false, message: (e as Error).message })
    }
  }

  const sunDir = useMemo(() => sunDirection(new Date(Math.floor(now / 5000) * 5000)), [now])

  const quakesStale = quakeFreshness(quakes.fetchedAt, now).stale
  const flightsStale = flights.fetchedAt == null || now - flights.fetchedAt > 10 * 60_000

  const rows: LayerRow[] = [
    ...SAT_GROUPS.map((g) => {
      const f = gp[g.id as keyof typeof gp]
      return {
        id: g.id, label: g.label, color: g.color, on: on[g.id], status: f.status, updatedAt: f.cacheTime, count: f.data.length,
        error: f.error, stale: gpStale(f.cacheTime, now),
        note: g.id === 'sa' ? 'Name-based lookup; may be incomplete' : undefined,
      } satisfies LayerRow
    }),
    { id: 'flights', label: 'Flights (OpenSky)', color: '#ffb000', on: on.flights, status: flights.status, updatedAt: flights.fetchedAt, count: flights.data.length, error: flights.error, stale: flightsStale },
    { id: 'quakes', label: 'Earthquakes (USGS)', color: '#ff3b5c', on: on.quakes, status: quakes.status, updatedAt: quakes.fetchedAt, count: quakes.data.length, error: quakes.error, stale: quakesStale },
  ]

  const chips: Chip[] = [
    ...['stations', 'starlink', 'weather', 'sa'].filter((id) => on[id]).map((id) => {
      const r = rows.find((x) => x.id === id)!
      return { label: `CelesTrak·${id}`, state: chipState(r), detail: r.updatedAt ? formatAge(ageMs(r.updatedAt, now)) : r.status } satisfies Chip
    }),
    ...(['flights', 'quakes'] as const).filter((id) => on[id]).map((id) => {
      const r = rows.find((x) => x.id === id)!
      return { label: id === 'flights' ? 'OpenSky' : 'USGS', state: chipState(r), detail: r.updatedAt ? formatAge(ageMs(r.updatedAt, now)) : r.status } satisfies Chip
    }),
  ]

  const info: Hud | null = useMemo(() => {
    if (!sel) return null
    const d = new Date(now)
    if (sel.kind === 'sat') {
      const sat = gp[sel.gid as keyof typeof gp].data[sel.i]
      if (!sat) return null
      const s = stateAt(sat, d)
      const fresh = satFreshness(sat, now)
      return {
        kind: `SATELLITE · ${SAT_GROUPS.find((g) => g.id === sel.gid)?.label ?? ''}`,
        title: sat.name,
        fresh,
        rows: s
          ? [
              ['NORAD ID', String(sat.norad)],
              ['Altitude', `${fmt(s.altKm, 1)} km`],
              ['Speed', `${fmt(s.speedKms, 2)} km/s`],
              ['Latitude', `${fmt(s.latDeg, 3)}°`],
              ['Longitude', `${fmt(s.lonDeg, 3)}°`],
              ['Period', `${fmt(sat.periodMin, 1)} min`],
            ]
          : [['State', 'Propagation failed (element set decayed or invalid)']],
        extra: <PassInfo sat={sat} now={now} />,
      } satisfies Hud
    }
    if (sel.kind === 'flight') {
      const f = flights.data[sel.i]
      if (!f) return null
      const r = deadReckon(f, now)
      return {
        kind: 'AIRCRAFT · OpenSky',
        title: f.callsign,
        fresh: flightFreshness(f, now),
        rows: [
          ['Registered in', f.country || 'n/a'],
          ['Altitude', f.altM != null ? `${Math.round(f.altM)} m` : 'n/a'],
          ['Speed', f.speedMs != null ? `${Math.round(f.speedMs * 3.6)} km/h` : 'n/a'],
          ['Heading', f.trackDeg != null ? `${Math.round(f.trackDeg)}°` : 'n/a'],
          ['Latitude', `${fmt(r.lat, 3)}° (dead-reckoned)`],
          ['Longitude', `${fmt(r.lon, 3)}° (dead-reckoned)`],
          ['Status', f.onGround ? 'On ground' : 'Airborne'],
        ],
      } satisfies Hud
    }
    const q = quakes.data[sel.i]
    if (!q) return null
    return {
      kind: 'EARTHQUAKE · USGS',
      title: `M${fmt(q.mag, 1)}`,
      fresh: { ...quakeFreshness(quakes.fetchedAt, now), dataTime: q.timeMs > 0 ? quakes.fetchedAt : null },
      rows: [
        ['Place', q.place],
        ['Origin time', new Date(q.timeMs).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'],
        ['Depth', `${fmt(q.depthKm, 1)} km`],
        ['Latitude', `${fmt(q.lat, 3)}°`],
        ['Longitude', `${fmt(q.lon, 3)}°`],
      ],
      extra: q.url ? <a className="hint" href={q.url} target="_blank" rel="noreferrer">USGS event page ↗</a> : undefined,
    } satisfies Hud
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, now, quakes.data, flights.data, gp.stations.data, gp.starlink.data, gp.weather.data, gp.sa.data])

  const selSat = sel?.kind === 'sat' ? gp[sel.gid as keyof typeof gp].data[sel.i] : null

  return (
    <div className="earth">
      <Canvas camera={{ position: startCam.toArray(), fov: 40, near: 0.01, far: 200 }} dpr={[1, 2]} onPointerMissed={() => setSel(null)}>
        <color attach="background" args={['#02060d']} />
        <Stars radius={90} depth={40} count={2500} factor={3} fade />
        <Suspense fallback={null}>
          <Globe sunDir={sunDir} onClick={() => setSel(null)} />
        </Suspense>
        <Html position={home} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="pin"><i />{OBSERVER.name}</div>
        </Html>
        {SAT_GROUPS.map((g) =>
          on[g.id] ? (
            <SatLayer
              key={g.id}
              sats={gp[g.id as keyof typeof gp].data}
              color={g.color}
              cacheStale={gpStale(gp[g.id as keyof typeof gp].cacheTime, now)}
              getTime={getTime}
              selected={sel?.kind === 'sat' && sel.gid === g.id ? sel.i : null}
              onPick={(i) => setSel({ kind: 'sat', gid: g.id, i })}
            />
          ) : null,
        )}
        {on.flights && <FlightLayer flights={flights.data} feedStale={flightsStale} getTime={getTime} selected={sel?.kind === 'flight' ? sel.i : null} onPick={(i) => setSel({ kind: 'flight', i })} />}
        {on.quakes && <QuakeLayer quakes={quakes.data} feedStale={quakesStale} selected={sel?.kind === 'quake' ? sel.i : null} onPick={(i) => setSel({ kind: 'quake', i })} />}
        {selSat && <OrbitPath sat={selSat} atMs={now} />}
        <OrbitControls enablePan={false} minDistance={1.12} maxDistance={12} rotateSpeed={0.5} zoomSpeed={0.7} />
      </Canvas>
      <HealthBar chips={chips} />
      <LayerPanel rows={rows} onToggle={(id) => setOn((o) => ({ ...o, [id]: !o[id] }))} now={now}>
        <AccuracyCheck onRun={runCheck} result={check.result} busy={check.busy} message={check.message} />
      </LayerPanel>
      <ObjectHud info={info} now={now} onClose={() => setSel(null)} />
      <TimeBar now={now} />
    </div>
  )
}

function chipState(r: LayerRow): Chip['state'] {
  if (!r.on) return 'off'
  if (r.status === 'loading') return 'loading'
  if (r.status === 'error' && r.updatedAt == null) return 'error'
  return r.stale ? 'stale' : r.status === 'error' ? 'error' : 'ok'
}
