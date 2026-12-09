import { AnnotationEditorType, getDocument, PDFDataRangeTransport } from 'pdfjs-dist'
import { EventBus, PDFLinkService, PDFViewer, RenderingStates } from 'pdfjs-dist/web/pdf_viewer.mjs'
import type { PDFPageView } from 'pdfjs-dist/web/pdf_viewer.mjs'

// A base canvas is at most 16 MiB of RGBA pixels. Detail canvases are disabled.
export const MAX_CANVAS_PIXELS = 4 * 1024 * 1024

export interface PdfRangeSource {
  length: number
  readRange: (begin: number, end: number) => Promise<Uint8Array>
  close: () => Promise<void>
}

type PdfViewerOptions = {
  container: HTMLDivElement
  onLoad: (pages: number) => void
  onPageChange: (page: number) => void
  onError: (error: Error) => void
} & ({ data: Uint8Array; range?: never } | { data?: never; range: PdfRangeSource })

class IpcPdfRangeTransport extends PDFDataRangeTransport {
  private aborted = false

  constructor(
    private readonly source: PdfRangeSource,
    private readonly onFailure: (error: Error) => void
  ) {
    super(source.length, null)
  }

  requestDataRange(begin: number, end: number): void {
    void this.source
      .readRange(begin, end)
      .then((data) => {
        if (this.aborted) return
        if (data.length !== end - begin) throw new Error('Lecture PDF incomplète.')
        this.onDataRange(begin, data)
      })
      .catch((reason: unknown) => {
        if (!this.aborted) {
          this.onFailure(reason instanceof Error ? reason : new Error(String(reason)))
        }
      })
  }

  abort(): void {
    this.aborted = true
  }
}

export interface PdfViewerHandle {
  ready: Promise<void>
  gotoPage: (page: number) => void
  zoomIn: () => void
  zoomOut: () => void
  destroy: () => Promise<void>
}

/** Owns one document, its worker, and every resource attached to its viewer. */
export function createPdfViewer({
  container,
  data,
  range,
  onLoad,
  onPageChange,
  onError
}: PdfViewerOptions): PdfViewerHandle {
  const lifetime = new AbortController()
  const eventBus = new EventBus()
  const linkService = new PDFLinkService({
    eventBus,
    externalLinkTarget: 2,
    externalLinkRel: 'noopener noreferrer nofollow'
  })
  const element = document.createElement('div')
  element.className = 'pdfViewer'
  container.replaceChildren(element)
  const resourceUrl = new URL('./pdfjs/', document.baseURI).href
  // PDF.js 6.5 supports abortSignal, but omits it from PDFViewerOptions.
  const options: ConstructorParameters<typeof PDFViewer>[0] & { abortSignal: AbortSignal } = {
    container,
    viewer: element,
    eventBus,
    linkService,
    abortSignal: lifetime.signal,
    maxCanvasPixels: MAX_CANVAS_PIXELS,
    enableDetailCanvas: false,
    annotationEditorMode: AnnotationEditorType.DISABLE,
    imageResourcesPath: `${resourceUrl}web/images/`
  }
  const viewer = new PDFViewer(options)
  linkService.setViewer(viewer)

  let disposed = false
  let destruction: Promise<void> | undefined
  let fitWidth = true
  let resizeFrame = 0
  let previousWidth = container.clientWidth

  // Keep visible pages and the queue's adjacent pre-render targets. Lightweight
  // page placeholders remain scrollable after their canvases and images are freed.
  const trimPages = (): void => {
    if (disposed) return
    const visible = viewer._getVisiblePages() as {
      first?: { id: number }
      last?: { id: number }
    }
    if (!visible.first || !visible.last) return
    const first = visible.first.id - 1
    const last = visible.last.id + 1
    for (const page of viewer.getCachedPageViews() as Set<PDFPageView>) {
      if (
        page.id !== null &&
        (page.id < first || page.id > last) &&
        page.renderingState !== RenderingStates.INITIAL
      ) {
        page.destroy()
      }
    }
  }

  const eventOptions = { signal: lifetime.signal }
  eventBus.on(
    'pagesinit',
    () => {
      if (disposed) return
      viewer.currentScaleValue = 'page-width'
      viewer.update()
      onLoad(viewer.pagesCount)
    },
    eventOptions
  )
  eventBus.on(
    'pagechanging',
    ({ pageNumber }: { pageNumber: number }) => {
      if (!disposed) onPageChange(pageNumber)
    },
    eventOptions
  )
  eventBus.on('updateviewarea', trimPages, eventOptions)
  eventBus.on(
    'pagerendered',
    ({ error }: { error?: Error }) => {
      if (disposed) return
      trimPages()
      if (error && error.name !== 'RenderingCancelledException') onError(error)
    },
    eventOptions
  )

  const resizeObserver = new ResizeObserver(() => {
    if (disposed || container.clientWidth === previousWidth) return
    previousWidth = container.clientWidth
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => {
      if (disposed || !viewer.pagesCount) return
      if (fitWidth) viewer.currentScaleValue = 'page-width'
      viewer.update()
    })
  })
  resizeObserver.observe(container)

  let loadingTask: ReturnType<typeof getDocument> | undefined

  const destroy = (): Promise<void> => {
    if (destruction) return destruction
    disposed = true
    resizeObserver.disconnect()
    cancelAnimationFrame(resizeFrame)
    for (const page of viewer.getCachedPageViews() as Set<PDFPageView>) page.destroy()
    viewer.setDocument(null)
    linkService.setDocument(null)
    lifetime.abort()
    element.remove()
    destruction = Promise.all([
      loadingTask?.destroy(),
      viewer.l10n?.destroy(),
      range?.close()
    ]).then(() => undefined)
    return destruction
  }

  // Include synchronous loading failures in the same cleanup path. Starting on
  // the next microtask also avoids creating a worker for an immediately closed view.
  const ready = Promise.resolve()
    .then(() => {
      if (disposed) return
      const transport = range
        ? new IpcPdfRangeTransport(range, (error) => {
            if (disposed) return
            onError(error)
            void destroy().catch((reason) => console.error('PDF cleanup failed', reason))
          })
        : undefined
      // For the in-memory test fixture, PDF.js transfers data to its worker.
      // App documents instead fetch only the ranges PDF.js actually needs.
      loadingTask = getDocument({
        data: range ? undefined : data,
        range: transport,
        rangeChunkSize: 256 * 1024,
        // Also prevents PDFViewer eagerly retrieving all 500+ page proxies.
        disableAutoFetch: true,
        disableStream: true,
        cMapUrl: `${resourceUrl}cmaps/`,
        standardFontDataUrl: `${resourceUrl}standard_fonts/`,
        wasmUrl: `${resourceUrl}wasm/`,
        iccUrl: `${resourceUrl}iccs/`
      })
      return loadingTask.promise
    })
    .then(async (pdf) => {
      if (disposed || !pdf) return
      // Validate here rather than leaving internal viewer initialization pending
      // if the first page is malformed.
      await pdf.getPage(1)
      if (disposed) return
      linkService.setDocument(pdf)
      viewer.setDocument(pdf)
    })
    .catch(async (reason: unknown) => {
      if (disposed) return
      onError(reason instanceof Error ? reason : new Error(String(reason)))
      await destroy()
    })

  const zoom = (factor: number): void => {
    if (disposed || !viewer.pagesCount) return
    fitWidth = false
    viewer.currentScale = Math.min(4, Math.max(0.25, viewer.currentScale * factor))
    viewer.update()
  }

  return {
    ready,
    gotoPage(page) {
      if (!disposed && page >= 1 && page <= viewer.pagesCount) viewer.currentPageNumber = page
    },
    zoomIn: () => zoom(1.2),
    zoomOut: () => zoom(1 / 1.2),
    destroy
  }
}
