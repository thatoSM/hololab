// Regenerates public/splats/hololab-satellite.splat. Run: npx tsx scripts/make-sample-splat.ts
import { writeFileSync, mkdirSync } from 'node:fs'
import { buildSatelliteSplats, encodeSplat } from '../src/splat/sample.ts'

mkdirSync('public/splats', { recursive: true })
const bytes = encodeSplat(buildSatelliteSplats())
writeFileSync('public/splats/hololab-satellite.splat', bytes)
console.log(`wrote ${bytes.length} bytes (${bytes.length / 32} splats)`)
