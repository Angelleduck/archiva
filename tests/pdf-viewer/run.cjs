/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const esbuild = require('esbuild')

const project = path.resolve(__dirname, '../..')
const pdfjs = path.dirname(require.resolve('pdfjs-dist/package.json'))
const temporaryRoot = path.resolve(os.tmpdir())
const directory = fs.mkdtempSync(path.join(temporaryRoot, 'archiva-pdf-test-'))
let exitCode = 1
try {
  esbuild.buildSync({
    entryPoints: [path.join(__dirname, 'renderer.js')],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'chrome134',
    alias: { '@tested-viewer': path.join(project, 'src/renderer/src/lib/pdf-viewer.ts') },
    outfile: path.join(directory, 'bundle.js'),
    define: { 'process.env.NODE_ENV': '"production"' }
  })
  fs.copyFileSync(
    path.join(pdfjs, 'build/pdf.worker.min.mjs'),
    path.join(directory, 'pdf.worker.min.mjs')
  )
  fs.copyFileSync(path.join(pdfjs, 'web/pdf_viewer.css'), path.join(directory, 'pdf_viewer.css'))
  for (const resource of ['standard_fonts', 'cmaps', 'wasm', 'iccs', 'web/images']) {
    fs.cpSync(path.join(pdfjs, resource), path.join(directory, 'pdfjs', resource), {
      recursive: true
    })
  }
  fs.writeFileSync(
    path.join(directory, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="pdf_viewer.css"><style>body{margin:0}#container{position:absolute;inset:0;overflow:auto}.pdfViewer{min-height:100%}</style></head><body><script type="module" src="bundle.js"></script></body></html>`
  )
  const env = { ...process.env, ARCHIVA_PDF_TEST_DIR: directory }
  delete env.ELECTRON_RUN_AS_NODE
  const args = [path.join(__dirname, 'main.cjs')]
  // Only opt out in environments that cannot start Chromium's sandbox. This
  // affects this isolated test process; the app's sandbox stays enabled.
  if (env.ARCHIVA_TEST_NO_SANDBOX === '1') args.unshift('--no-sandbox')
  const test = spawnSync(require('electron'), args, {
    env,
    stdio: 'inherit',
    windowsHide: true,
    timeout: 130000
  })
  if (test.error) throw test.error
  exitCode = test.status ?? 1
} finally {
  const target = path.resolve(directory)
  if (
    path.dirname(target) !== temporaryRoot ||
    !path.basename(target).startsWith('archiva-pdf-test-')
  ) {
    console.error('Refusing to remove an unexpected test directory')
    process.exit(1)
  }
  fs.rmSync(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
}
process.exitCode = exitCode
