import { GlobalWorkerOptions } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import 'pdfjs-dist/web/pdf_viewer.css'
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { createPdfViewer, type PdfViewerHandle } from '../lib/pdf-viewer'

GlobalWorkerOptions.workerSrc = workerSrc

function PDFViewerContent({ id, token }: { id?: string; token?: string }): React.JSX.Element {
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<PdfViewerHandle | null>(null)
  const [filename, setFilename] = useState('Document PDF')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [message, setMessage] = useState<string>()

  useEffect(() => {
    let active = true
    let viewer: PdfViewerHandle | undefined
    const request = token
      ? window.api.document.preview(token)
      : window.api.document.view(Number(id))
    request
      .then((result) => {
        if (!result.success) {
          if (active) setMessage(result.message)
          return
        }
        const close = (): Promise<void> => window.api.document.closeView(result.handle)
        if (!active) {
          void close().catch((error) => console.error('PDF cleanup failed', error))
          return
        }
        setFilename(result.filename)
        try {
          viewer = createPdfViewer({
            container: containerRef.current!,
            range: {
              length: result.length,
              readRange: (begin, end) => window.api.document.readRange(result.handle, begin, end),
              close
            },
            onLoad: (pages) => {
              if (active) setTotal(pages)
            },
            onPageChange: (currentPage) => {
              if (active) setPage(currentPage)
            },
            onError: (error) => {
              if (active) setMessage(`Impossible d’afficher ce PDF : ${error.message}`)
            }
          })
        } catch (error) {
          void close().catch((reason) => console.error('PDF cleanup failed', reason))
          throw error
        }
        viewerRef.current = viewer
        return viewer.ready
      })
      .catch(() => {
        if (active) setMessage('Impossible de charger ce document.')
      })
    return () => {
      active = false
      viewerRef.current = null
      void viewer?.destroy().catch((error) => console.error('PDF cleanup failed', error))
    }
  }, [id, token])

  return (
    <div className="flex h-[calc(100vh-6rem)] min-h-80 flex-col gap-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (window.history.state?.idx > 0) navigate(-1)
            else navigate(token ? '/import' : '/documents')
          }}
          className="cursor-pointer rounded p-2 hover:bg-gray-200"
          aria-label="Retour"
        >
          <ArrowLeft />
        </button>
        <h1 className="truncate text-lg font-semibold">{filename}</h1>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Page précédente"
          disabled={!total || page <= 1}
          onClick={() => viewerRef.current?.gotoPage(page - 1)}
          className="disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft />
        </button>
        <span aria-live="polite">{total ? `${page} / ${total}` : 'Chargement…'}</span>
        <button
          type="button"
          aria-label="Page suivante"
          disabled={!total || page >= total}
          onClick={() => viewerRef.current?.gotoPage(page + 1)}
          className="disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          aria-label="Réduire le zoom"
          disabled={!total}
          onClick={() => viewerRef.current?.zoomOut()}
          className="ml-3 disabled:opacity-40 cursor-pointer"
        >
          <Minus />
        </button>
        <button
          type="button"
          aria-label="Augmenter le zoom"
          disabled={!total}
          onClick={() => viewerRef.current?.zoomIn()}
          className="disabled:opacity-40 cursor-pointer"
        >
          <Plus />
        </button>
      </div>
      {message && (
        <p role="alert" className="text-red-500">
          {message}
        </p>
      )}
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border bg-gray-100">
        <div
          ref={containerRef}
          className="absolute inset-0 overflow-auto"
          aria-label="Document PDF"
        />
      </div>
    </div>
  )
}

export default function PDFViewerPage(): React.JSX.Element {
  const { id, token } = useParams()
  const key = token ? `preview:${token}` : `document:${id}`
  return <PDFViewerContent key={key} id={id} token={token} />
}
