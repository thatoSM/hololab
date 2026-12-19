import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Stamps dist/sw.js with a hash of dist/index.html (which names every hashed asset), so each deploy gets its own shell cache. */
function swBuildId(): Plugin {
  let outDir = 'dist'
  return {
    name: 'hololab-sw-build-id',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir
    },
    closeBundle() {
      const id = createHash('sha256').update(readFileSync(`${outDir}/index.html`)).digest('hex').slice(0, 12)
      const sw = readFileSync(`${outDir}/sw.js`, 'utf8')
      writeFileSync(`${outDir}/sw.js`, sw.replaceAll('__BUILD_ID__', id))
    },
  }
}

export default defineConfig({
  plugins: [react(), swBuildId()],
  build: { chunkSizeWarningLimit: 1500 },
})
