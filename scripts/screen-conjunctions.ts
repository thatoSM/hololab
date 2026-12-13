// Usage: npx tsx scripts/screen-conjunctions.ts <gpDir> <outFile>
// Screens ISS/stations and South African satellites against the active + debris catalogues for 24 h.
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expandGpFile, type GpFile, type GpRecord } from '../src/earth/data/celestrak'
import { buildSat, type Sat } from '../src/earth/sat/propagate'
import { screen } from '../src/earth/conjunction/screen'

const [dir, outFile] = process.argv.slice(2)
if (!dir || !outFile) throw new Error('usage: screen-conjunctions.ts <gpDir> <outFile>')

const load = (id: string): { file: GpFile; records: GpRecord[] } | null => {
  const p = join(dir, `${id}.json`)
  if (!existsSync(p)) return null
  const file = JSON.parse(readFileSync(p, 'utf8')) as GpFile
  return { file, records: expandGpFile(file) }
}
const toSats = (recs: GpRecord[]) => recs.map((r, i) => ({ r, i, s: buildSat(r) })).filter((x): x is { r: GpRecord; i: number; s: Sat } => x.s !== null)

const prim = ['stations', 'sa'].map(load).filter(Boolean) as NonNullable<ReturnType<typeof load>>[]
const sec = ['active', 'debris'].map(load).filter(Boolean) as NonNullable<ReturnType<typeof load>>[]
const primaries = prim.flatMap((g) => toSats(g.records).map((x) => ({ ...x, row: g.file.rows[x.i] })))
const secondaries = sec.flatMap((g) => toSats(g.records).map((x) => ({ ...x, row: g.file.rows[x.i] })))
const fromMs = Date.now()
const t0 = Date.now()
const hits = primaries.length && secondaries.length ? screen(primaries.map((p) => p.s), secondaries.map((s) => s.s), { fromMs, hours: 24, thresholdKm: 5 }) : []
const dedup = new Map<string, (typeof hits)[number]>()
for (const h of hits) {
  const k = `${primaries[h.primary].r.norad}|${secondaries[h.secondary].r.norad}|${Math.round(h.tcaMs / 60000)}`
  if (!dedup.has(k)) dedup.set(k, h)
}
const events = [...dedup.values()].slice(0, 200).map((h) => ({
  a: { name: primaries[h.primary].r.name, norad: primaries[h.primary].r.norad, row: primaries[h.primary].row },
  b: { name: secondaries[h.secondary].r.name, norad: secondaries[h.secondary].r.norad, row: secondaries[h.secondary].row },
  tcaMs: Math.round(h.tcaMs),
  missKm: +h.missKm.toFixed(3),
  relSpeedKms: +h.relSpeedKms.toFixed(2),
}))
const sources = Object.fromEntries([...prim, ...sec].map((g) => [g.file.group, g.file.fetchedAt]))
writeFileSync(
  outFile,
  JSON.stringify({
    generatedAt: new Date().toISOString(), fromMs, hours: 24, thresholdKm: 5,
    primaries: primaries.length, secondaries: secondaries.length, computeSeconds: +((Date.now() - t0) / 1000).toFixed(1),
    sources, fields: ['name', 'norad', 'epoch', 'mm', 'ecc', 'inc', 'raan', 'argp', 'ma', 'bstar', 'mmdot', 'mmddot', 'setno', 'rev'],
    method: 'SGP4 on CelesTrak GP mean elements, 30 s coarse step, golden-section refinement. Screening only: element-set error is km-level, so these are candidates, not collision probabilities.',
    events,
  }),
)
console.log(`${primaries.length} primaries x ${secondaries.length} secondaries -> ${events.length} events in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
