/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

if (process.versions.electron) {
  const { app, BrowserWindow } = require('electron')
  const directory = process.env.ARCHIVA_IMPORT_TEST_DIR
  if (!directory) throw new Error('Run using npm run test:import-flow')
  app.setPath('userData', path.join(directory, 'profile'))
  app.commandLine.appendSwitch('disable-gpu')
  app.commandLine.appendSwitch('disable-background-timer-throttling')
  app.whenReady().then(async () => {
    const window = new BrowserWindow({
      show: false,
      width: 1024,
      height: 768,
      webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false }
    })
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    let exitCode = 0
    try {
      await window.loadFile(path.join(directory, 'index.html'))
      const result = await window.webContents.executeJavaScript('window.runImportRegression()')
      console.log('Import navigation regression passed:', JSON.stringify(result))
    } catch (error) {
      console.error(error.stack || error)
      exitCode = 1
    } finally {
      window.destroy()
      app.exit(exitCode)
    }
  })
  setTimeout(() => {
    console.error('Import regression timed out')
    app.exit(1)
  }, 60000).unref()
} else {
  const { spawnSync } = require('node:child_process')
  const esbuild = require('esbuild')
  const project = path.resolve(__dirname, '../..')
  const temporaryRoot = path.resolve(os.tmpdir())
  const directory = fs.mkdtempSync(path.join(temporaryRoot, 'archiva-import-test-'))
  try {
    esbuild.buildSync({
      entryPoints: [path.join(__dirname, 'renderer.jsx')],
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'chrome134',
      alias: { '@renderer': path.join(project, 'src/renderer/src') },
      outfile: path.join(directory, 'bundle.js'),
      define: { 'process.env.NODE_ENV': '"production"' }
    })
    fs.writeFileSync(
      path.join(directory, 'index.html'),
      '<!doctype html><html><head><meta charset="utf-8"></head><body><script type="module" src="bundle.js"></script></body></html>'
    )
    const env = { ...process.env, ARCHIVA_IMPORT_TEST_DIR: directory }
    delete env.ELECTRON_RUN_AS_NODE
    const result = spawnSync(require('electron'), [__filename], {
      env,
      stdio: 'inherit',
      windowsHide: true,
      timeout: 65000
    })
    if (result.error) throw result.error
    process.exitCode = result.status ?? 1
  } finally {
    const target = path.resolve(directory)
    if (
      path.dirname(target) !== temporaryRoot ||
      !path.basename(target).startsWith('archiva-import-test-')
    ) {
      console.error('Refusing to remove an unexpected test directory')
      process.exit(1)
    }
    fs.rmSync(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
}
