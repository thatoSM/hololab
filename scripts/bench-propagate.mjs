// CPU-only benchmark: SGP4 for N synthetic Starlink-like satellites (53 deg, ~550 km, 15.06 rev/day).
// This measures the worker's per-tick cost only. It says nothing about GPU/frame rate.
import { json2satrec, propagate, gstime, eciToEcf } from 'satellite.js'
const N = Number(process.argv[2] ?? 8000)
const sats = Array.from({ length: N }, (_, i) =>
  json2satrec({ OBJECT_NAME: 'SYN', OBJECT_ID: 'x', EPOCH: '2026-12-13T12:00:00.000000', MEAN_MOTION: 15.06, ECCENTRICITY: 0.0001, INCLINATION: 53,
    RA_OF_ASC_NODE: (i * 7.3) % 360, ARG_OF_PERICENTER: (i * 13.1) % 360, MEAN_ANOMALY: (i * 29.7) % 360, NORAD_CAT_ID: i, ELEMENT_SET_NO: 1, REV_AT_EPOCH: 1,
    BSTAR: 0.0002, MEAN_MOTION_DOT: 0.0001, MEAN_MOTION_DDOT: 0 }))
const run = (t) => { const d = new Date(t), g = gstime(d); let s = 0; for (const r of sats) { const pv = propagate(r, d); if (pv) { const e = eciToEcf(pv.position, g); s += e.x } } return s }
run(Date.now())
const times = []
for (let k = 0; k < 20; k++) { const t0 = performance.now(); run(Date.now() + k * 60000); times.push(performance.now() - t0) }
times.sort((a, b) => a - b)
console.log(JSON.stringify({ satellites: N, runs: times.length, medianMs: +times[10].toFixed(2), maxMs: +times.at(-1).toFixed(2), node: process.version }))
