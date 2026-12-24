import { Suspense, type ElementRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html, OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { Globe } from './scene/Globe'
import { PassImageLayer, ConjunctionLayer, CoverageLayer, FlightLayer, OrbitPath, QuakeLayer, SatLayer } from './scene/layers'
import { FpsCounter, PerfPanel } from './perf/PerfPanel'
import { FrameLimiter, GpuInfo, PerfProbe } from './perf/PerfProbe'
import { capRecords, PERF, PerfStore } from './perf/perf'
import { PASSES_BASE } from './rf/data'
import { objectRecord } from './conjunction/data'
import { accumulateCoverage, gapCells } from './data/coverage'
import { PassImagePanel, ConjunctionPanel, AccuracyCheck, HealthBar, LayerPanel, ObjectHud, TimeBar, type CheckResult, type Chip, type Hud, type LayerRow } from './ui/panels'
import { fetchIssLive, positionErrorKm } from './accuracy'
import { usePassImages, useConjunctions, useFlights, useInsar, useNow, useQuakes, useSatGroup } from './hooks'
import { InsarLayer } from './insar/InsarLayer'
import { InsarPanel } from './insar/InsarPanel'
import { insarFreshness } from './insar/grid'
import { latLonToScene, sceneToLatLon, OBSERVER } from './geo'
import { HistoryPanel } from './history/HistoryPanel'
import { useHistory, type Place } from './history/useHistory'
import { sunDirection } from './sun'
import { SAT_GROUPS, gpStale } from './data/celestrak'
import { deadReckon, flightFreshness, SA_BBOX } from './data/opensky'
import { quakeFreshness } from './data/usgs'
import { formatAge, ageMs } from './freshness'
import { OfflineBadge } from '../pwa/OfflineBadge'
import { useOnline } from '../pwa/hooks'
import { buildSat, satFreshness, stateAt } from './sat/propagate'
import { PassInfo } from './ui/PassInfo'
import { ViewTracker, WebcamPins } from './webcams/WebcamLayer'
import { WebcamPanel, WebcamPlayer } from './webcams/WebcamPanel'
import { useWebcams } from './webcams/useWebcams'
import { CITY_DIST, MIN_DIST, type View, type Webcam } from './webcams/data'
import './earth.css'

type Sel = { kind: 'sat'; gid: string; i: number } | { kind: 'flight'; i: number } | { kind: 'quake'; i: number } | null

const fmt = (n: number, d = 2) => n.toFixed(d)
const home = latLonToScene(OBSERVER.lat, OBSERVER.lon)
const startCam = new THREE.Vector3(...home).multiplyScalar(3.4)

export function EarthWatch() {
  const now = useNow(1000)
  // Time shift (minutes, -1440..+1440). The ref lets render loops read it without re-rendering.
  const [offsetMin, setOffsetMinState] = useState(0)
  const offsetRef = useRef(0)
  const setOffsetMin = (m: number) => {
    offsetRef.current = m
    setOffsetMinState(m)
  }
  const getTime = useCallback(() => Date.now() + offsetRef.current * 60_000, [])
  const simNow = now + offsetMin * 60_000
  const [lowData, setLowData] = useState(() => {
    const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    return Boolean(c?.saveData) || c?.effectiveType === '2g' || c?.effectiveType === 'slow-2g'
  })
  // Performance mode: manual toggle, or switched on automatically when fps stays under 30. Auto never fights a manual "off".
  const [perfStore] = useState(() => new PerfStore())
  const [perf, setPerf] = useState(false)
  const [perfAuto, setPerfAuto] = useState(false)
  const perfOptOut = useRef(false)
  const [on, setOn] = useState<Record<string, boolean>>({ stations: true, starlink: false, weather: false, sa: false, flights: true, quakes: true, conj: true, rf: true, insar: false, webcams: false })
  const [sel, setSel] = useState<Sel>(null)
  const [showGaps, setShowGaps] = useState(true)
  const [conjSel, setConjSel] = useState<number | null>(null)
  // "What passed over here?": armed, then the next globe clicks pick the place.
  const [asking, setAsking] = useState(false)
  const [place, setPlace] = useState<Place | null>(null)
  const history = useHistory(asking ? place : null)
  const controls = useRef<ElementRef<typeof OrbitControls>>(null)
  const seen = useRef(new Set<string>())
  const [gaps, setGaps] = useState(() => gapCells(seen.current))
  const [check, setCheck] = useState<{ result: CheckResult | null; busy: boolean; message: string | null }>({ result: null, busy: false, message: null })

  const quakes = useQuakes(on.quakes, lowData)
  const conj = useConjunctions(on.conj)
  const rf = usePassImages(on.rf)
  const insar = useInsar(on.insar)
  const flights = useFlights(on.flights, lowData)
  const [camView, setCamView] = useState<View | null>(null)
  const camDist = useRef(3.4)
  const onCamDist = useCallback((d: number) => (camDist.current = d), [])
  const webcams = useWebcams(on.webcams, camView)
  const [playing, setPlaying] = useState<Webcam | null>(null)
  const closePlayer = useCallback(() => setPlaying(null), [])
  const flyTo = (lat: number, lon: number, dist: number) => {
    const c = controls.current
    if (!c) return
    c.object.position.set(...latLonToScene(lat, lon)).multiplyScalar(dist)
    c.target.set(0, 0, 0)
    c.update()
  }
  // A cluster pin zooms in; a single camera (or a cluster at the closest zoom) opens the player.
  const pickCam = (c: Webcam) => {
    if (c.clusterSize > 1 && camDist.current > MIN_DIST + 0.001) flyTo(c.lat, c.lon, Math.max(MIN_DIST, 1 + (camDist.current - 1) / 3))
    else setPlaying(c)
  }
  const gp = {
    stations: useSatGroup('stations', on.stations, lowData),
    starlink: useSatGroup('starlink', on.starlink && !lowData, lowData),
    weather: useSatGroup('weather', on.weather, lowData),
    sa: useSatGroup('sa', on.sa, lowData),
  }
  const gpuName = useRef('unknown')
  const starlinkShown = useMemo(() => (perf ? capRecords(gp.starlink.data, PERF.starlinkCap) : gp.starlink.data), [perf, gp.starlink.data])
  const satData = { stations: gp.stations.data, starlink: starlinkShown, weather: gp.weather.data, sa: gp.sa.data }
  useEffect(() => {
    perfStore.setContext(() => ({
      starlinkShown: on.starlink ? starlinkShown.length : 0,
      starlinkTotal: gp.starlink.data.length,
      perfMode: perf,
      pixelRatio: lowData || perf ? 1 : Math.min(window.devicePixelRatio, 2),
      gpu: gpuName.current,
    }))
  })
  const setPerfMode = useCallback((next: boolean, auto: boolean) => {
    setPerf(next)
    setPerfAuto(next && auto)
    if (!auto) perfOptOut.current = !next
    // Starlink indices change when the cap changes, so a selected Starlink would point at a different satellite.
    setSel((s) => (s?.kind === 'sat' && s.gid === 'starlink' ? null : s))
  }, [])

  const online = useOnline()
  const feedList = [
    { on: on.quakes, t: quakes.fetchedAt, c: quakes.fromCache },
    { on: on.flights, t: flights.fetchedAt, c: flights.fromCache },
    { on: on.conj, t: conj.fetchedAt, c: conj.fromCache },
    { on: on.rf, t: rf.fetchedAt, c: rf.fromCache },
    ...SAT_GROUPS.map((g) => {
      const f = gp[g.id as keyof typeof gp]
      return { on: on[g.id], t: f.cacheTime ?? f.fetchedAt, c: f.fromCache }
    }),
  ].filter((f) => f.on && f.t != null)

  // Coverage is accumulated per session: a cell leaves the gap list once any aircraft has been reported in it.
  useEffect(() => {
    if (flights.fetchedAt && accumulateCoverage(seen.current, flights.data) > 0) setGaps(gapCells(seen.current))
  }, [flights.data, flights.fetchedAt])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSel(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const runCheck = async () => {
    const rec = gp.stations.data.find((s) => s.norad === 25544)
    const iss = rec ? buildSat(rec) : null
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

  const quakeList = useMemo(() => (offsetMin < 0 ? quakes.data.filter((q) => q.timeMs <= simNow) : quakes.data), [quakes.data, offsetMin, simNow])
  const conjPair = useMemo(() => {
    const e = conjSel != null ? conj.data?.events[conjSel] : null
    if (!e || !conj.data) return null
    const ra = objectRecord(e.a, conj.data.fields)
    const rb = objectRecord(e.b, conj.data.fields)
    const a = ra && buildSat(ra)
    const b = rb && buildSat(rb)
    return a && b ? { a, b } : null
  }, [conjSel, conj.data])

  const sunDir = useMemo(() => sunDirection(new Date(Math.floor(simNow / 5000) * 5000)), [simNow])
  const selSat = useMemo(() => {
    if (sel?.kind !== 'sat') return null
    const rec = satData[sel.gid as keyof typeof satData][sel.i]
    return rec ? buildSat(rec) : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, gp.stations.data, starlinkShown, gp.weather.data, gp.sa.data])

  const quakesStale = quakeFreshness(quakes.fetchedAt, now).stale
  const flightsStale = flights.fetchedAt == null || now - flights.fetchedAt > 10 * 60_000

  const rows: LayerRow[] = [
    ...SAT_GROUPS.map((g) => {
      const f = gp[g.id as keyof typeof gp]
      return {
        id: g.id, label: g.label, color: g.color, on: on[g.id], status: f.status, updatedAt: f.cacheTime, count: satData[g.id as keyof typeof satData].length,
        error: f.error, stale: gpStale(f.cacheTime, now),
        note: g.id === 'sa' ? 'Name-based lookup; may be incomplete' : g.id === 'starlink' && perf && f.data.length > starlinkShown.length ? `Performance mode: showing ${starlinkShown.length} of ${f.data.length}` : undefined,
      } satisfies LayerRow
    }),
    { id: 'flights', label: 'Flights (OpenSky)', color: '#ffb000', on: on.flights, status: flights.status, updatedAt: flights.fetchedAt, count: flights.data.length, error: flights.error, stale: flightsStale },
    { id: 'conj', label: 'Close approaches (24 h)', color: '#ff2d2d', on: on.conj, status: conj.status, updatedAt: conj.data ? Date.parse(conj.data.generatedAt) : null, count: conj.data?.events.length ?? 0, error: conj.error, stale: conj.data ? now - Date.parse(conj.data.generatedAt) > 12 * 3600_000 : false },
    { id: 'rf', label: 'Weather images (own receiver)', color: '#b388ff', on: on.rf, status: rf.status, updatedAt: rf.data ? Date.parse(rf.data.updatedAt) : null, count: rf.data?.images.length ?? 0, error: rf.error, stale: false },
    { id: 'insar', label: 'Ground movement (InSAR, 2017)', color: '#1e8cff', on: on.insar, status: insar.status, updatedAt: insar.data ? Date.parse(insar.data.file.secondaryDate) : null, count: insar.data ? 1 : 0, error: insar.error, stale: insar.data ? insarFreshness(insar.data.file, now).stale : false, note: 'Opt-in. Historical: one 2017 image pair, Vaal area only' },
    { id: 'webcams', label: 'Public webcams (Windy)', color: '#3dff9a', on: on.webcams, status: webcams.status, updatedAt: webcams.fetchedAt, count: webcams.data.length, error: null, stale: false, note: 'Opt-in. Loads only the area in view' },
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
    if (sel.kind === 'sat') {
      const sat = selSat
      if (!sat) return null
      const s = stateAt(sat, new Date(simNow))
      const fresh = satFreshness(sat, simNow)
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
    const q = quakeList[sel.i]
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
  }, [sel, now, simNow, selSat, quakeList, quakes.fetchedAt, flights.data])

  return (
    <div className="earth">
      <Canvas camera={{ position: startCam.toArray(), fov: 40, near: 0.01, far: 200 }} dpr={lowData || perf ? [1, 1] : [1, 2]} frameloop={perf ? 'demand' : 'always'} onPointerMissed={() => setSel(null)}>
        <color attach="background" args={['#02060d']} />
        <PerfProbe store={perfStore} autoEnabled={!perf && !perfOptOut.current} onAuto={() => setPerfMode(true, true)} />
        <GpuInfo onGpu={(n) => (gpuName.current = n)} />
        {perf && <FrameLimiter />}
        <Stars radius={90} depth={40} count={perf ? 800 : 2500} factor={3} fade />
        <Suspense fallback={null}>
          <Globe
            sunDir={sunDir}
            onClick={(p, dragPx) => {
              setSel(null)
              if (asking && dragPx < 5) setPlace(sceneToLatLon(p.x, p.y, p.z))
            }}
          />
        </Suspense>
        <Html position={home} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="pin"><i />{OBSERVER.name}</div>
        </Html>
        {SAT_GROUPS.map((g) =>
          on[g.id] ? (
            <SatLayer
              key={g.id}
              records={satData[g.id as keyof typeof satData]}
              lowData={lowData || perf}
              pointScale={perf ? PERF.pointScale : 1}
              color={g.color}
              cacheStale={gpStale(gp[g.id as keyof typeof gp].cacheTime, now)}
              getTime={getTime}
              selected={sel?.kind === 'sat' && sel.gid === g.id ? sel.i : null}
              onPick={(i) => setSel({ kind: 'sat', gid: g.id, i })}
            />
          ) : null,
        )}
        {asking && place && (
          <mesh position={latLonToScene(place.lat, place.lon, 20)}>
            <sphereGeometry args={[0.008, 12, 12]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        )}
        {on.flights && offsetMin === 0 && <FlightLayer flights={flights.data} feedStale={flightsStale} getTime={getTime} selected={sel?.kind === 'flight' ? sel.i : null} onPick={(i) => setSel({ kind: 'flight', i })} />}
        {on.quakes && <QuakeLayer quakes={quakeList} feedStale={quakesStale} selected={sel?.kind === 'quake' ? sel.i : null} onPick={(i) => setSel({ kind: 'quake', i })} />}
        {on.flights && showGaps && flights.fetchedAt != null && <CoverageLayer gaps={gaps} bbox={SA_BBOX} />}
        {on.insar && insar.data && <InsarLayer file={insar.data.file} values={insar.data.values} dim={insarFreshness(insar.data.file, now).stale} />}
        {on.rf && rf.data?.images.slice(0, 5).map((im) => <PassImageLayer key={im.file} image={im} base={PASSES_BASE} dim={now - im.losMs > 24 * 3600_000} />)}
        {on.webcams && <ViewTracker controls={controls} onView={setCamView} onDist={onCamDist} />}
        {on.webcams && <WebcamPins cams={webcams.data} now={now} onPick={pickCam} />}
        {on.conj && conjPair && <ConjunctionLayer a={conjPair.a} b={conjPair.b} getTime={getTime} />}
        {selSat && <OrbitPath sat={selSat} atMs={simNow} />}
        <OrbitControls ref={controls} enablePan={false} minDistance={1.12} maxDistance={12} rotateSpeed={0.5} zoomSpeed={0.7} />
      </Canvas>
      <OfflineBadge online={online} anyFromCache={feedList.some((f) => f.c)} times={feedList.map((f) => f.t)} now={now} />
      <HealthBar chips={chips} />
      <FpsCounter store={perfStore} perf={perf} auto={perfAuto} />
      <LayerPanel
        rows={rows}
        onToggle={(id) => !(lowData && id === 'starlink') && setOn((o) => ({ ...o, [id]: !o[id] }))}
        now={now}
        lowData={lowData}
        onLowData={() => {
          setLowData((v) => !v)
          setOn((o) => ({ ...o, starlink: false }))
        }}
      >
        <label className="layer on lowdata">
          <input type="checkbox" checked={showGaps} onChange={() => setShowGaps((v) => !v)} />
          <span className="lname">Flight coverage gaps</span>
          <span className="lmeta">Amber = no aircraft reported there yet this session ({gaps.length} cells). Could be empty sky or no ADS-B receivers nearby; OpenSky cannot tell which. Oceans and remote land are usually under-covered. Dashed box = area we query.</span>
        </label>
        <PerfPanel store={perfStore} perf={perf} auto={perfAuto} onToggle={() => setPerfMode(!perf, false)} starlinkOn={on.starlink} starlinkTotal={gp.starlink.data.length} />
        <button
          className="btn reset"
          onClick={() => {
            controls.current?.object.position.copy(startCam)
            controls.current?.target.set(0, 0, 0)
            controls.current?.update()
          }}
        >
          RESET VIEW · SOUTHERN AFRICA
        </button>
        <button
          className="btn"
          onClick={() => {
            setSel(null)
            setAsking((v) => !v)
          }}
          aria-pressed={asking}
        >
          WHAT PASSED OVER HERE?
        </button>
        {on.webcams && <WebcamPanel feed={webcams} view={camView} now={now} onCity={(lat, lon) => flyTo(lat, lon, CITY_DIST)} onOpen={setPlaying} />}
        {on.conj && (
          <ConjunctionPanel
            file={conj.data}
            selected={conjSel}
            now={now}
            onSelect={(i) => {
              setConjSel(i)
              const e = conj.data?.events[i]
              if (e) setOffsetMin(Math.max(-1440, Math.min(1440, Math.round((e.tcaMs - Date.now()) / 60_000))))
            }}
          />
        )}
        {on.rf && <PassImagePanel index={rf.data} now={now} />}
        {on.insar && insar.data && <InsarPanel data={insar.data} now={now} offline={insar.status === 'error'} />}
        <AccuracyCheck onRun={runCheck} result={check.result} busy={check.busy} message={check.message} />
      </LayerPanel>
      {on.webcams && playing && <WebcamPlayer cam={webcams.data.find((c) => c.id === playing.id) ?? playing} now={now} onClose={closePlayer} />}
      {asking && !sel ? (
        <HistoryPanel place={place} history={history} now={now} onClose={() => setAsking(false)} />
      ) : (
        <ObjectHud info={info} now={now} onClose={() => setSel(null)} />
      )}
      <TimeBar simNow={simNow} offsetMin={offsetMin} onOffset={setOffsetMin} />
    </div>
  )
}

function chipState(r: LayerRow): Chip['state'] {
  if (!r.on) return 'off'
  if (r.status === 'loading') return 'loading'
  if (r.status === 'error' && r.updatedAt == null) return 'error'
  return r.stale ? 'stale' : r.status === 'error' ? 'error' : 'ok'
}
