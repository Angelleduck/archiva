import { DeleteModal } from '@renderer/components/document/modal/delete'
import { formatFileSize } from '@renderer/lib/format'
import { FileText, FileUp, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate, useOutletContext } from 'react-router-dom'
import type { LibraryDocument } from '../../../shared/documents'
import type { DocumentImportState } from '@renderer/hooks/use-document-import'

export default function Import(): React.JSX.Element {
  const {
    selectedFiles: documents,
    importing,
    selecting,
    importProgress,
    completedImports,
    selectFiles: handleSelectFile,
    importFiles: handleImport,
    removeSelectedFile
  } = useOutletContext<DocumentImportState>()
  const navigate = useNavigate()
  const [files, setFiles] = useState<LibraryDocument[]>([])
  const [refreshKey, setRefreshKey] = useState(0)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [documentObject, setDocumentObject] = useState<LibraryDocument>()

  useEffect(() => {
    let active = true
    async function getDocument(): Promise<void> {
      try {
        const result = await window.api.document.getRecent()
        if (active && result.success) setFiles(result.data)
        else if (active) toast.error('Impossible de charger les documents récents.')
      } catch {
        if (active) toast.error('Impossible de charger les documents récents.')
      }
    }
    void getDocument()
    return () => {
      active = false
    }
  }, [refreshKey, completedImports])

  const handleDeleteFile = async (doc: LibraryDocument): Promise<boolean> => {
    try {
      const result = await window.api.document.delete(doc)
      if (!result.success) {
        toast.error(result.message || 'Impossible de supprimer ce document.')
        return false
      }
      toast.success(result.message || 'Document supprimé.')
      if (result.warning) toast(result.warning, { icon: '⚠️' })
      setRefreshKey((prev) => prev + 1)
      return true
    } catch {
      toast.error('Impossible de supprimer ce document.')
      return false
    }
  }

  const handleCloseDeleteModal = (): void => {
    setShowDeleteModal(false)
  }

  const handleDeleteClick = (doc: LibraryDocument): void => {
    setDocumentObject(doc)
    setShowDeleteModal(true)
  }

  return (
    <>
      {showDeleteModal && documentObject && (
        <DeleteModal
          onCloseModal={handleCloseDeleteModal}
          doc={documentObject}
          onDelete={handleDeleteFile}
        />
      )}
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-medium text-content">Importer des documents</h1>
          <p className="text-sm text-subtle">
            Ajoutez des PDF à votre bibliothèque pour les retrouver facilement.
          </p>
        </header>

        <section className="rounded-xl border border-outline bg-surface p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-medium text-content">Choisir des fichiers</h2>
            <p className="mt-1 text-sm text-subtle">
              Sélectionnez un ou plusieurs PDF depuis votre ordinateur.
            </p>
          </div>
          <button
            type="button"
            className="flex w-full cursor-pointer items-center gap-4 rounded-lg border border-dashed
              border-outline-strong px-4 py-5 text-left transition-colors hover:border-ring hover:bg-highlight/50
              focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none
              disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleSelectFile}
            disabled={importing || selecting}
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-highlight text-link">
              <FileUp size={22} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-content">
                Sélectionner des fichiers PDF
              </span>
              <span className="mt-0.5 block text-xs text-subtle">
                Vous pourrez les consulter avant de les importer.
              </span>
            </span>
          </button>

          {documents.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-3 text-sm font-medium text-content">
                Fichiers sélectionnés · {documents.length}
              </h3>
              <ul className="max-h-64 space-y-2 overflow-y-auto">
                {documents.map((doc) => (
                  <li
                    key={doc.previewToken}
                    className="flex min-w-0 items-center gap-3 rounded-lg border border-outline px-3 py-2.5"
                  >
                    <FileText size={19} className="shrink-0 text-subtle" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => navigate(`/import/preview/${doc.previewToken}`)}
                      className="min-w-0 flex-1 cursor-pointer truncate text-left text-sm text-content
                        hover:text-link focus-visible:rounded-sm focus-visible:ring-2
                        focus-visible:ring-ring focus-visible:outline-none"
                      title={doc.filename}
                    >
                      {doc.filename}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSelectedFile(doc.previewToken)}
                      disabled={importing || selecting}
                      aria-label={`Retirer ${doc.filename} de la sélection`}
                      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md
                        text-subtle hover:bg-hover hover:text-content
                        focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none
                        disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <X size={17} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 border-t border-outline pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-subtle" role="status" aria-live="polite">
              {importing
                ? `Importation en cours · ${importProgress.done}/${importProgress.total}`
                : documents.length > 0
                  ? `${documents.length} fichier(s) prêt(s) à importer`
                  : 'Aucun fichier sélectionné'}
            </p>
            <button
              type="button"
              className="cursor-pointer rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-on-brand
                transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-ring
                focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none
                disabled:cursor-not-allowed disabled:opacity-50"
              onClick={handleImport}
              disabled={importing || selecting || documents.length === 0}
            >
              {importing ? 'Importation…' : 'Importer les documents'}
            </button>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-outline bg-surface">
          <div className="px-5 py-4 sm:px-6">
            <h2 className="font-medium text-content">Ajoutés récemment</h2>
            <p className="mt-1 text-sm text-subtle">Vos derniers documents importés.</p>
          </div>
          {files.length === 0 ? (
            <p className="border-t border-outline px-5 py-8 text-center text-sm text-subtle">
              Aucun document importé pour le moment.
            </p>
          ) : (
            <ul className="divide-y divide-outline border-t border-outline">
              {files.map((doc) => (
                <li key={doc.id} className="flex min-w-0 items-center gap-3 px-5 py-3 sm:px-6">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-hover text-subtle">
                    <FileText size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/documents/${doc.id}/view`)}
                      className="block max-w-full cursor-pointer truncate text-left text-sm font-medium
                        text-content hover:text-link focus-visible:rounded-sm
                        focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      title={doc.filename}
                    >
                      {doc.filename}
                    </button>
                    <p className="mt-0.5 text-xs text-subtle">{formatFileSize(doc.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteClick(doc)}
                    aria-label={`Supprimer ${doc.filename}`}
                    className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md
                      text-subtle hover:bg-danger-muted hover:text-danger
                      focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
