/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow } = require('electron')
const path = require('node:path')

const directory = process.env.ARCHIVA_PDF_TEST_DIR
if (!directory) throw new Error('Run this test using npm run test:pdf-memory')
app.setPath('userData', path.join(directory, 'profile'))
app.commandLine.appendSwitch('disable-gpu')
app.commandLine.appendSwitch('disable-background-timer-throttling')
app.commandLine.appendSwitch('disable-renderer-backgrounding')

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    show: false,
    width: 1024,
    height: 768,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false }
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('console-message', (event) => {
    if (event.level === 'error') console.error('RENDERER:', event.message)
    else if (event.message.startsWith('PDF TEST')) console.log(event.message)
  })
  window.webContents.on('render-process-gone', (_event, details) => {
    console.error('Renderer exited', details)
    app.exit(1)
  })
  let exitCode = 0
  try {
    await window.loadFile(path.join(directory, 'index.html'))
    const { results, ...summary } = await window.webContents.executeJavaScript(
      'window.runPdfRegression()'
    )
    console.log('PDF lifecycle regression passed:', JSON.stringify(summary))
    if (
      !results.every(
        (sample) =>
          !sample.label.includes('closed') || (sample.workers === 0 && sample.canvases === 0)
      )
    ) {
      throw new Error('Resources remained after closing a PDF')
    }
  } catch (error) {
    console.error(error.stack || error)
    exitCode = 1
  } finally {
    window.destroy()
    app.exit(exitCode)
  }
})
setTimeout(() => {
  console.error('PDF regression timed out')
  app.exit(1)
}, 120000).unref()
