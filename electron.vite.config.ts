import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'

// PDF.js requests these resources by filename, so keep their names stable in
// both the dev server and the packaged renderer instead of relying on a CDN.
function pdfjsAssets(): Plugin {
  const packageRoot = dirname(
    createRequire(resolve('package.json')).resolve('pdfjs-dist/package.json')
  )
  const assets = new Map<string, string>()
  for (const directory of ['cmaps', 'standard_fonts', 'wasm', 'iccs', 'web/images']) {
    for (const entry of readdirSync(resolve(packageRoot, directory), { withFileTypes: true })) {
      if (entry.isFile()) {
        assets.set(`pdfjs/${directory}/${entry.name}`, resolve(packageRoot, directory, entry.name))
      }
    }
  }
  const contentTypes: Record<string, string> = {
    '.js': 'text/javascript',
    '.wasm': 'application/wasm',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.gif': 'image/gif'
  }

  return {
    name: 'archiva-pdfjs-assets',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        // Exact allowlist lookup: request paths never become filesystem paths.
        const asset = assets.get((request.url ?? '').split('?')[0].slice(1))
        if (!asset) return next()
        response.setHeader(
          'Content-Type',
          contentTypes[extname(asset)] ?? 'application/octet-stream'
        )
        response.end(readFileSync(asset))
      })
    },
    generateBundle() {
      for (const [fileName, filename] of assets) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(filename) })
      }
    }
  }
}

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [
      pdfjsAssets(),
      react({
        babel: {
          plugins: ['babel-plugin-react-compiler']
        }
      }),
      tailwindcss()
    ]
  }
})
