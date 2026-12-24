// Fetches CelesTrak GP data (JSON/OMM) and writes compact per-group files for the app.
// Usage: node scripts/fetch-celestrak.mjs <outDir>
// Rules we follow: one request per group query, sequential with a pause, identifying User-Agent,
// run from CI at most every 3 h (CelesTrak data changes about every 2 h). A failed group keeps the
// previous file so the app shows an honest, growing data age instead of nothing.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const outDir = process.argv[2]
if (!outDir) throw new Error('usage: fetch-celestrak.mjs <outDir>')

// Keep in sync with src/earth/data/celestrak.ts (SAT_GROUPS, GP_FIELDS, OMM_KEYS).
const GROUPS = [
  { id: 'stations', queries: ['GROUP=stations'] },
  { id: 'starlink', queries: ['GROUP=starlink'] },
  { id: 'weather', queries: ['GROUP=weather'] },
  // Earth-observation satellites for "What passed over here?". The CATNR queries make sure Sentinel-2A/B/C and Landsat 8/9 are in.
  { id: 'resource', queries: ['GROUP=resource', ...[40697, 42063, 60989, 39084, 49260].map((n) => `CATNR=${n}`)] },
  { id: 'active', queries: ['GROUP=active'] },
  // Debris catalogues (names per CelesTrak's supplemental/debris lists; unverified from this build environment).
  { id: 'debris', queries: ['GROUP=cosmos-1408-debris', 'GROUP=fengyun-1c-debris', 'GROUP=iridium-33-debris', 'GROUP=cosmos-2251-debris'] },
  { id: 'sa', queries: ['ZACUBE', 'SUMBANDILA', 'MDASAT', 'NSIGHT', 'TSHEPISO', 'SUNSAT'].map((n) => `NAME=${n}`) },
]
const FIELDS = ['name', 'norad', 'epoch', 'mm', 'ecc', 'inc', 'raan', 'argp', 'ma', 'bstar', 'mmdot', 'mmddot', 'setno', 'rev']
const KEYS = ['OBJECT_NAME', 'NORAD_CAT_ID', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT', 'ELEMENT_SET_NO', 'REV_AT_EPOCH']
const UA = 'HoloLab-cache/1.0 (+https://github.com/thatoSM/hololab; scheduled every 3h)'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchQuery(q) {
  const url = `https://celestrak.org/NORAD/elements/gp.php?${q}&FORMAT=json`
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  const text = await res.text()
  if (res.status === 404) return [] // CelesTrak answers 404 when a query matches nothing (seen for NAME=SUMBANDILA)
  if (!res.ok) throw new Error(`${q}: HTTP ${res.status}`)
  try {
    const j = JSON.parse(text)
    return Array.isArray(j) ? j : []
  } catch {
    return [] // CelesTrak answers plain text such as "No GP data found" for empty queries
  }
}

mkdirSync(outDir, { recursive: true })
let failed = 0
for (const g of GROUPS) {
  try {
    const byId = new Map()
    for (const q of g.queries) {
      for (const o of await fetchQuery(q)) byId.set(o.NORAD_CAT_ID, o)
      await sleep(3000)
    }
    if (byId.size === 0) throw new Error('no records')
    const rows = [...byId.values()].map((o) => KEYS.map((k) => o[k] ?? 0))
    const file = { group: g.id, fetchedAt: new Date().toISOString(), source: 'https://celestrak.org/NORAD/elements/gp.php', fields: FIELDS, rows }
    writeFileSync(join(outDir, `${g.id}.json`), JSON.stringify(file))
    console.log(`${g.id}: ${rows.length} objects`)
  } catch (e) {
    failed++
    console.error(`${g.id}: FAILED ${e.message} (keeping previous file if any)`)
  }
}
if (failed === GROUPS.length) process.exit(1)
