// Compares SGP4-predicted ISS position (from a TLE) with a live ISS position API.
// Run behind a proxy with: NODE_USE_ENV_PROXY=1 node scripts/accuracy-check.mjs
// Usage: node scripts/accuracy-check.mjs [samples=8] [gapSeconds=3]
// Both numbers come from api.wheretheiss.at (free, ~1 request/s limit), so this tests our
// propagation + coordinate handling against their live solution. It is NOT an independent
// ground-truth check, and the TLE age printed below shows how stale the elements were.
import { twoline2satrec, propagate, gstime, eciToGeodetic, degreesLat, degreesLong, geodeticToEcf, degreesToRadians } from 'satellite.js'

const n = Number(process.argv[2] ?? 8)
const gap = Number(process.argv[3] ?? 3)
const base = 'https://api.wheretheiss.at/v1/satellites/25544'
const j = async (u) => {
  const r = await fetch(u, { headers: { 'User-Agent': 'HoloLab-accuracy-check/1.0' } })
  if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`)
  return r.json()
}
const tle = await j(`${base}/tles`)
const rec = twoline2satrec(tle.line1, tle.line2)
const epochMs = Date.UTC(2000 + Math.floor(rec.epochyr % 100), 0, 1) + (rec.epochdays - 1) * 86400000
const results = []
for (let i = 0; i < n; i++) {
  let live
  try {
    live = await j(base)
  } catch (err) {
    console.error(`sample ${i + 1} skipped: ${err.cause?.code ?? err.message}`)
    continue
  }
  const t = new Date(live.timestamp * 1000)
  const pv = propagate(rec, t)
  const geo = eciToGeodetic(pv.position, gstime(t))
  const pred = { lat: degreesLat(geo.latitude), lon: degreesLong(geo.longitude), alt: geo.height }
  const e = (p) => geodeticToEcf({ latitude: degreesToRadians(p.lat), longitude: degreesToRadians(p.lon), height: p.alt })
  const a = e(pred), b = e({ lat: live.latitude, lon: live.longitude, alt: live.altitude })
  const errKm = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
  results.push({ t: t.toISOString(), errKm, tleAgeH: (t - epochMs) / 3600000, pred, live: { lat: live.latitude, lon: live.longitude, alt: live.altitude } })
  console.log(`${t.toISOString()}  error ${errKm.toFixed(3)} km  (TLE age ${((t - epochMs) / 3600000).toFixed(1)} h)`)
  await new Promise((r) => setTimeout(r, gap * 1000))
}
const errs = results.map((r) => r.errKm).sort((x, y) => x - y)
console.log(JSON.stringify({ n: errs.length, minKm: errs[0], medianKm: errs[Math.floor(errs.length / 2)], maxKm: errs.at(-1), tleHeader: tle.header, tleEpoch: new Date(epochMs).toISOString() }, null, 1))
