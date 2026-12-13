// Usage: npx tsx scripts/publish-pass-image.ts <image.png> <norad> <aosMs> <losMs> <weather.json> <outDir>
// Copies the image into <outDir>/images and adds an entry (with a sampled ground track) to <outDir>/index.json. Keeps the newest 20.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expandGpFile, type GpFile } from '../src/earth/data/celestrak'
import { buildSat, stateAt } from '../src/earth/sat/propagate'

const [img, noradS, aosS, losS, gp, outDir] = process.argv.slice(2)
if (!outDir) throw new Error('usage: publish-pass-image.ts <image> <norad> <aosMs> <losMs> <weather.json> <outDir>')
const norad = Number(noradS), aos = Number(aosS), los = Number(losS)
const cfg = JSON.parse(readFileSync(new URL('../ground-station/satellites.json', import.meta.url), 'utf8'))
const rec = expandGpFile(JSON.parse(readFileSync(gp, 'utf8')) as GpFile).find((r) => r.norad === norad)
const sat = rec && buildSat(rec)
if (!sat) throw new Error(`NORAD ${norad} not in ${gp}`)
const track: { lat: number; lon: number }[] = []
const n = 40
for (let i = 0; i <= n; i++) {
  const s = stateAt(sat, new Date(aos + ((los - aos) * i) / n))
  if (s) track.push({ lat: +s.latDeg.toFixed(3), lon: +s.lonDeg.toFixed(3) })
}
mkdirSync(join(outDir, 'images'), { recursive: true })
const file = `${new Date(aos).toISOString().replace(/[:.]/g, '-')}_${norad}${/\.\w+$/.exec(basename(img))?.[0] ?? '.png'}`
copyFileSync(img, join(outDir, 'images', file))
const indexPath = join(outDir, 'index.json')
const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : { images: [] }
index.images.unshift({ file: `images/${file}`, name: rec.name, norad, aosMs: aos, losMs: los, swathKm: cfg.swathKm, track, flipU: false, flipV: false, elementEpochMs: rec.epochMs, georef: 'approximate ribbon along ground track, unprojected image' })
for (const old of index.images.splice(20)) rmSync(join(outDir, old.file), { force: true })
index.updatedAt = new Date().toISOString()
writeFileSync(indexPath, JSON.stringify(index, null, 1))
console.log(`published ${file}, ${index.images.length} images in index`)
