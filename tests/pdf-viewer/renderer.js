/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { GlobalWorkerOptions } from 'pdfjs-dist'
import * as testedViewer from '@tested-viewer'
import { createPdf } from './fixture.js'

GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.mjs', location.href).href

const counts = { created: 0, terminated: 0, live: 0 }
const NativeWorker = window.Worker
window.Worker = class extends NativeWorker {
  constructor(...args) {
    super(...args)
    counts.created++
    counts.live++
    this.testTerminated = false
  }
  terminate() {
    if (!this.testTerminated) {
      this.testTerminated = true
      counts.terminated++
      counts.live--
    }
    return super.terminate()
  }
}
const blobUrls = new Set()
const createObjectURL = URL.createObjectURL.bind(URL)
const revokeObjectURL = URL.revokeObjectURL.bind(URL)
URL.createObjectURL = (blob) => {
  const url = createObjectURL(blob)
  blobUrls.add(url)
  return url
}
URL.revokeObjectURL = (url) => {
  blobUrls.delete(url)
  return revokeObjectURL(url)
}
const listeners = new Set()
const addEventListener = window.addEventListener.bind(window)
const removeEventListener = window.removeEventListener.bind(window)
window.addEventListener = (type, handler, options) => {
  if (['keydown', 'beforeprint', 'afterprint'].includes(type)) {
    const record = {
      type,
      handler,
      capture: typeof options === 'boolean' ? options : !!options?.capture
    }
    if (!options?.signal?.aborted) listeners.add(record)
    options?.signal?.addEventListener('abort', () => listeners.delete(record), { once: true })
  }
  return addEventListener(type, handler, options)
}
window.removeEventListener = (type, handler, options) => {
  const capture = typeof options === 'boolean' ? options : !!options?.capture
  for (const record of listeners) {
    if (record.type === type && record.handler === handler && record.capture === capture)
      listeners.delete(record)
  }
  return removeEventListener(type, handler, options)
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
function assert(value, message) {
  if (!value) throw new Error(message)
}
async function until(predicate, message, timeout = 15000) {
  const start = performance.now()
  while (!predicate()) {
    if (performance.now() - start > timeout) throw new Error(`Timed out: ${message}`)
    await delay(30)
  }
}
function metrics(label) {
  const canvases = [...document.querySelectorAll('.page canvas')]
  return {
    label,
    workers: counts.live,
    blobUrls: blobUrls.size,
    windowListeners: listeners.size,
    pages: document.querySelectorAll('.page').length,
    canvases: canvases.length,
    pixels: canvases.reduce((sum, canvas) => sum + canvas.width * canvas.height, 0),
    largestCanvas: Math.max(0, ...canvases.map((canvas) => canvas.width * canvas.height))
  }
}

// Only this adapter depends on the controller's public interface.
function mount(data = createPdf(), options = {}) {
  const container = document.createElement('div')
  container.id = 'container'
  document.body.querySelector('#container')?.remove()
  document.body.append(container)
  const state = { pageNumber: 1, numPages: 0, loaded: false, errors: [] }
  const controller = testedViewer.createPdfViewer({
    container,
    data,
    onLoad: (pages) => Object.assign(state, { numPages: pages, loaded: true }),
    onPageChange: (page) => {
      state.pageNumber = page
    },
    onError: (error) => state.errors.push(String(error)),
    ...options
  })
  return { container, controller, state }
}

function pageElement(pageNumber) {
  return document.querySelector(`.page[data-page-number="${pageNumber}"]`)
}
async function rendered(pageNumber) {
  await until(() => {
    const element = pageElement(pageNumber)
    return (
      element?.querySelector('canvas')?.width > 0 &&
      element?.querySelector('.textLayer span')?.textContent?.includes(`Page ${pageNumber} of`)
    )
  }, `page ${pageNumber} canvas and selectable text`)
  await delay(150)
}
async function close(session) {
  await session.controller.destroy()
  session.container.remove()
  await until(
    () => counts.live === 0 && blobUrls.size === 0 && listeners.size === 0,
    'workers, Blob URLs and listeners released'
  )
}

window.runPdfRegression = async () => {
  const results = []
  let session
  try {
    for (let cycle = 1; cycle <= 3; cycle++) {
      console.log('PDF TEST cycle', cycle)
      session = mount()
      await rendered(1)
      assert(session.state.numPages === 500, 'Document must contain 500 pages')
      for (const page of [50, 100, 250, 500]) {
        session.controller.gotoPage(page)
        await rendered(page)
        const sample = metrics(`cycle-${cycle}-page-${page}`)
        assert(sample.canvases <= 5, `Too many retained page canvases: ${sample.canvases}`)
        assert(
          sample.largestCanvas <= 4 * 1024 * 1024 + 8192,
          `Canvas exceeds raster budget: ${sample.largestCanvas}`
        )
        results.push(sample)
      }
      session.controller.gotoPage(50)
      await rendered(50)
      session.controller.gotoPage(500)
      await rendered(500)
      const span = pageElement(500).querySelector('.textLayer span')
      const range = document.createRange()
      range.selectNodeContents(span)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      assert(window.getSelection().toString().includes('Page 500'), 'Text must remain selectable')
      window.getSelection().removeAllRanges()
      await close(session)
      results.push(metrics(`cycle-${cycle}-closed`))
      session = undefined
    }

    console.log('PDF TEST resize and scroll')
    session = mount()
    await rendered(1)
    const fittedWidth = pageElement(1).offsetWidth
    session.container.style.width = '650px'
    session.container.style.right = 'auto'
    await until(() => pageElement(1).offsetWidth < fittedWidth, 'resize refits page width')
    await rendered(1)
    results.push(metrics('resized'))
    session.container.style.removeProperty('width')
    session.container.style.removeProperty('right')
    await until(() => pageElement(1).offsetWidth === fittedWidth, 'resize restores page width')
    session.container.scrollTop = pageElement(200).offsetTop
    await until(() => session.state.pageNumber === 200, 'scroll updates current page')
    await rendered(200)
    results.push(metrics('scrolled'))
    session.controller.gotoPage(300)
    session.controller.gotoPage(450)
    session.controller.gotoPage(100)
    await rendered(100)
    await until(() => !!pageElement(100).querySelector('.annotationLayer a'), 'internal PDF link')
    pageElement(100).querySelector('.annotationLayer a').click()
    await rendered(101)
    results.push(metrics('internal-link-followed'))
    const initialWidth = pageElement(101).offsetWidth
    for (let i = 0; i < 12; i++) session.controller.zoomIn()
    await until(() => pageElement(101).offsetWidth > initialWidth, 'zoom changes page width')
    await rendered(101)
    const zoomed = metrics('zoomed')
    assert(
      zoomed.largestCanvas <= 4 * 1024 * 1024 + 8192,
      'Zoomed canvas must respect the raster budget'
    )
    results.push(zoomed)
    await close(session)
    session = undefined

    console.log('PDF TEST bounded range loading')
    const pdfBytes = createPdf(500, 8 * 1024 * 1024)
    let maxRange = 0
    let rangeCalls = 0
    let rangeBytesRead = 0
    let closedRanges = 0
    session = mount(undefined, {
      range: {
        length: pdfBytes.length,
        readRange: async (begin, end) => {
          rangeCalls++
          maxRange = Math.max(maxRange, end - begin)
          rangeBytesRead += end - begin
          return pdfBytes.slice(begin, end)
        },
        close: async () => {
          closedRanges++
        }
      }
    })
    await rendered(1)
    session.controller.gotoPage(500)
    await rendered(500)
    assert(rangeCalls > 0, 'Range loading must request bytes on demand')
    assert(maxRange <= 256 * 1024, `Range request exceeded the chunk budget: ${maxRange}`)
    assert(rangeBytesRead < pdfBytes.length / 2, 'Viewer must not load the entire PDF')
    await close(session)
    assert(closedRanges === 1, 'Range source must close with the viewer')
    results.push(metrics('range-source-closed'))
    session = undefined

    console.log('PDF TEST large image range loading')
    const imagePdf = createPdf(370, 0, true)
    let imageBytesRead = 0
    let maxImageRange = 0
    session = mount(undefined, {
      range: {
        length: imagePdf.length,
        readRange: async (begin, end) => {
          assert(end - begin <= 512 * 1024, 'Read exceeds the document:read-range IPC limit')
          imageBytesRead += end - begin
          maxImageRange = Math.max(maxImageRange, end - begin)
          return imagePdf.slice(begin, end)
        },
        close: async () => {}
      }
    })
    await rendered(1)
    await until(() => pageElement(1)?.dataset.loaded === 'true', 'large image finishes rendering')
    assert(session.state.numPages === 370, 'Large image fixture must contain 370 pages')
    assert(imageBytesRead > 3 * 1024 * 1024, 'The large image stream must actually be read')
    assert(maxImageRange <= 512 * 1024, 'Image reads must respect the IPC limit')
    assert(session.state.errors.length === 0, session.state.errors.join('\n'))
    session.controller.gotoPage(370)
    await rendered(370)
    await close(session)
    results.push(metrics('large-image-source-closed'))
    session = undefined

    console.log('PDF TEST pending loads')
    for (let i = 0; i < 3; i++) {
      session = mount()
      // Let getDocument create its worker, but close before loading finishes.
      await Promise.resolve()
      await close(session)
      results.push(metrics(`closed-during-load-${i + 1}`))
      session = undefined
    }

    console.log('PDF TEST invalid documents')
    session = mount(new TextEncoder().encode('This is not a PDF.'))
    await until(() => session.state.errors.length > 0, 'invalid PDF error')
    await close(session)
    results.push(metrics('invalid-pdf-closed'))
    session = undefined
    // A bad input can throw synchronously inside getDocument. Its viewer and
    // observers must still be cleaned up through the same failure path.
    session = mount({ invalid: true })
    await until(() => session.state.errors.length > 0, 'invalid input error')
    await close(session)
    results.push(metrics('invalid-input-closed'))
    session = undefined
    return {
      success: true,
      fixturePages: 500,
      fixtureBytes: createPdf().byteLength,
      rangeFixtureBytes: pdfBytes.byteLength,
      rangeBytesRead,
      workersCreated: counts.created,
      workersTerminated: counts.terminated,
      maxRetainedCanvases: Math.max(...results.map((sample) => sample.canvases)),
      maxCanvasPixels: Math.max(...results.map((sample) => sample.largestCanvas)),
      samples: results.length,
      results
    }
  } finally {
    if (session) await close(session)
  }
}
