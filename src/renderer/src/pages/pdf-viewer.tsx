import { usePDFSlick } from '@pdfslick/react'
import { GlobalWorkerOptions } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

// PDFSlick's default worker URL is relative to its own module, which is
// different after Vite prebundles dependencies in development.
GlobalWorkerOptions.workerSrc = workerSrc

function PDFPages({ data }: { data: ArrayBuffer }): React.JSX.Element {
  const { viewerRef, usePDFSlickStore, PDFSlickViewer, isDocumentLoaded, error } = usePDFSlick(
    data,
    { scaleValue: 'page-width' }
  )
  const page = usePDFSlickStore((state) => state.pageNumber)
  const total = usePDFSlickStore((state) => state.numPages)
  const pdfSlick = usePDFSlickStore((state) => state.pdfSlick)

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Page précédente"
          disabled={!isDocumentLoaded || page <= 1}
          onClick={() => pdfSlick?.gotoPage(page - 1)}
          className="disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft />
        </button>
        <span>{isDocumentLoaded ? `${page} / ${total}` : 'Chargement…'}</span>
        <button
          type="button"
          aria-label="Page suivante"
          disabled={!isDocumentLoaded || page >= total}
          onClick={() => pdfSlick?.gotoPage(page + 1)}
          className="disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          aria-label="Réduire le zoom"
          disabled={!isDocumentLoaded}
          onClick={() => pdfSlick?.decreaseScale()}
          className="ml-3 disabled:opacity-40 cursor-pointer"
        >
          <Minus />
        </button>
        <button
          type="button"
          aria-label="Augmenter le zoom"
          disabled={!isDocumentLoaded}
          onClick={() => pdfSlick?.increaseScale()}
          className="disabled:opacity-40 cursor-pointer"
        >
          <Plus />
        </button>
      </div>
      {error && (
        <p role="alert" className="text-red-500">
          Impossible d’afficher ce PDF : {error.message}
        </p>
      )}
      <div className="pdfSlick relative min-h-0 flex-1 rounded-lg border bg-gray-100">
        <PDFSlickViewer viewerRef={viewerRef} usePDFSlickStore={usePDFSlickStore} />
      </div>
    </>
  )
}

function PDFViewerContent({ id, token }: { id?: string; token?: string }): React.JSX.Element {
  const navigate = useNavigate()
  const [document, setDocument] = useState<{ filename: string; data: ArrayBuffer }>()
  const [message, setMessage] = useState<string>()

  useEffect(() => {
    let active = true
    const request = token
      ? window.api.document.preview(token)
      : window.api.document.view(Number(id))
    request
      .then((result) => {
        if (!active) return
        if (!result.success) {
          setMessage(result.message)
        } else {
          setDocument({
            filename: result.filename,
            data: Uint8Array.from(result.data).buffer
          })
        }
      })
      .catch(() => {
        if (active) setMessage('Impossible de charger ce document.')
      })
    return () => {
      active = false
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
        <h1 className="truncate text-lg font-semibold">{document?.filename ?? 'Document PDF'}</h1>
      </div>
      {message ? (
        <p role="alert" className="text-red-500">
          {message}
        </p>
      ) : document ? (
        <PDFPages key={token ?? id} data={document.data} />
      ) : (
        <p>Chargement du PDF…</p>
      )}
    </div>
  )
}

export default function PDFViewerPage(): React.JSX.Element {
  const { id, token } = useParams()
  const key = token ? `preview:${token}` : `document:${id}`
  return <PDFViewerContent key={key} id={id} token={token} />
}
