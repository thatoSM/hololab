// Compares our conjunction screening with a CelesTrak SOCRATES export.
// Usage: node scripts/compare-socrates.mjs <socrates.csv> <conjunctions.json>
// Get the CSV from https://celestrak.org/SOCRATES/ (the "CSV" download of the sort order you like) and our
// file from https://raw.githubusercontent.com/thatoSM/hololab/data/conjunctions.json.
// NOT RUN YET: celestrak.org was unreachable from the build environment, and the column names below follow
// SOCRATES' documented CSV header from memory. The parser is header-driven and fails loudly if they differ.
import { readFileSync } from 'node:fs'

const [csvPath, jsonPath] = process.argv.slice(2)
if (!csvPath || !jsonPath) throw new Error('usage: compare-socrates.mjs <socrates.csv> <conjunctions.json>')

export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/)
  const head = lines[0].split(',').map((h) => h.replace(/"/g, '').trim())
  const need = ['NORAD_CAT_ID_1', 'NORAD_CAT_ID_2', 'TCA', 'TCA_RANGE']
  for (const n of need) if (!head.includes(n)) throw new Error(`SOCRATES CSV is missing column ${n}; found: ${head.join(', ')}`)
  return lines.slice(1).map((l) => {
    const c = l.split(',').map((x) => x.replace(/"/g, '').trim())
    const o = Object.fromEntries(head.map((h, i) => [h, c[i]]))
    return { a: Number(o.NORAD_CAT_ID_1), b: Number(o.NORAD_CAT_ID_2), tcaMs: Date.parse(o.TCA.includes('Z') ? o.TCA : o.TCA.replace(' ', 'T') + 'Z'), rangeKm: Number(o.TCA_RANGE) }
  })
}

const soc = parseCsv(readFileSync(csvPath, 'utf8'))
const ours = JSON.parse(readFileSync(jsonPath, 'utf8')).events
const rows = []
for (const e of ours) {
  const m = soc.find((s) => ((s.a === e.a.norad && s.b === e.b.norad) || (s.a === e.b.norad && s.b === e.a.norad)) && Math.abs(s.tcaMs - e.tcaMs) < 600_000)
  rows.push(m ? { pair: `${e.a.name} x ${e.b.name}`, tcaDiffS: (e.tcaMs - m.tcaMs) / 1000, rangeDiffKm: e.missKm - m.rangeKm, ourKm: e.missKm, socratesKm: m.rangeKm } : { pair: `${e.a.name} x ${e.b.name}`, unmatched: true, ourKm: e.missKm })
}
console.table(rows)
const matched = rows.filter((r) => !r.unmatched)
console.log(`${matched.length}/${rows.length} of our events have a SOCRATES match within 10 min.`)
if (matched.length) {
  const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]
  console.log(`median |TCA diff| ${med(matched.map((r) => Math.abs(r.tcaDiffS))).toFixed(1)} s, median |range diff| ${med(matched.map((r) => Math.abs(r.rangeDiffKm))).toFixed(2)} km`)
}
console.log('Note: SOCRATES only screens pairs where at least one object is a payload with public ephemeris-class interest; unmatched events are not necessarily errors.')
