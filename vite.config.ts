import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const build = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')

/** Stamps the service worker with this build, so every deploy gets a fresh cache. */
function stampServiceWorker(): Plugin {
  let outDir = 'dist'
  return {
    name: 'stamp-sw',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const file = resolve(outDir, 'sw.js')
      writeFileSync(file, readFileSync(file, 'utf8').replace('__BUILD__', build))
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), stampServiceWorker()],
  define: { __BUILD__: JSON.stringify(build) },
})
