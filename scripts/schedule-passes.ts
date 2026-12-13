// Usage: npx tsx scripts/schedule-passes.ts <weather.json> [hours=24] > ground-station/schedule.json
// Uses the same predictor as the app (src/earth/sat/passes.ts) for the Meteor-M candidates in ground-station/satellites.json.
import { readFileSync } from 'node:fs'
import { expandGpFile, type GpFile } from '../src/earth/data/celestrak'
import { buildSat } from '../src/earth/sat/propagate'
import { findPasses } from '../src/earth/sat/passes'

const [gpFile, hoursArg] = process.argv.slice(2)
if (!gpFile) throw new Error('usage: schedule-passes.ts <weather.json> [hours]')
const cfg = JSON.parse(readFileSync(new URL('../ground-station/satellites.json', import.meta.url), 'utf8'))
const records = expandGpFile(JSON.parse(readFileSync(gpFile, 'utf8')) as GpFile)
const fromMs = Date.now()
const passes: unknown[] = []
for (const c of cfg.satellites) {
  const rec = records.find((r) => r.norad === c.norad)
  const sat = rec && buildSat(rec)
  if (!sat) {
    console.error(`NORAD ${c.norad} (${c.name}) not found in ${gpFile}; skipped`)
    continue
  }
  for (const p of findPasses(sat, fromMs, Number(hoursArg ?? 24), false)) {
    if (p.maxElDeg >= cfg.minElevationDeg) passes.push({ name: c.name, norad: c.norad, freqMHz: c.lrptFreqMHz, aosMs: p.startMs, losMs: p.endMs, maxElDeg: +p.maxElDeg.toFixed(1), riseAz: Math.round(p.riseAzDeg), setAz: Math.round(p.setAzDeg), elementEpoch: new Date(rec.epochMs).toISOString() })
  }
}
passes.sort((a, b) => (a as { aosMs: number }).aosMs - (b as { aosMs: number }).aosMs)
console.log(JSON.stringify({ generatedAt: new Date().toISOString(), minElevationDeg: cfg.minElevationDeg, passes }, null, 1))
