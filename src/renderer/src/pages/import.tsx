import { DeleteModal } from '@renderer/components/document/modal/delete'
import { formatFileSize } from '@renderer/lib/format'
import { Download, File, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate, useOutletContext } from 'react-router-dom'
import type { LibraryDocument, SelectedDocumentFile } from '../../../shared/documents'

export default function Import(): React.JSX.Element {
  const { selectedFiles: documents, setSelectedFiles: setDocuments } = useOutletContext<{
    selectedFiles: SelectedDocumentFile[]
    setSelectedFiles: React.Dispatch<React.SetStateAction<SelectedDocumentFile[]>>
  }>()
  const navigate = useNavigate()
  const [files, setFiles] = useState<LibraryDocument[]>([])
  const [refreshKey, setRefreshKey] = useState(0)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [documentObject, setDocumentObject] = useState<LibraryDocument>()
  const [importing, setImporting] = useState(false)
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 })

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
  }, [refreshKey])

  async function handleSelectFile(): Promise<void> {
    try {
      const result = await window.api.document.selectFile()
      if (result.success) setDocuments(result.data)
    } catch {
      toast.error('Impossible de sélectionner les fichiers.')
    }
  }

  async function handleImport(): Promise<void> {
    if (documents.length === 0 || importing) {
      return
    }
    setImporting(true)
    setImportProgress({ done: 0, total: documents.length })
    const failedTokens = new Set<string>()
    try {
      for (const [index, document] of documents.entries()) {
        try {
          const { filesNotImported } = await window.api.document.importFile([document])
          if (filesNotImported.length) {
            failedTokens.add(document.previewToken)
            toast.error(`Impossible d'importer ${document.filename}`)
          }
        } catch {
          failedTokens.add(document.previewToken)
          toast.error(`Impossible d'importer ${document.filename}`)
        }
        setImportProgress({ done: index + 1, total: documents.length })
      }
      if (failedTokens.size === 0) toast.success('Documents importés')
      setDocuments((previous) => previous.filter((doc) => failedTokens.has(doc.previewToken)))
      setRefreshKey((prev) => prev + 1)
    } finally {
      setImporting(false)
    }
  }

  const handleRemoveSelectedDocument = (idx: number): void => {
    setDocuments((files) => files.filter((_, index) => idx !== index))
  }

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
      <div className="space-y-4">
        <div className="p-6 rounded-lg bg-white border border-gray-200">
          <h3 className="text-lg font-semibold mb-4">Importer des documents</h3>
          <div className="space-y-6">
            <button
              type="button"
              className="flex py-4 w-full justify-center items-center border-2 border-blue-300
              rounded-lg font-semibold text-blue-300 gap-2 cursor-pointer"
              onClick={handleSelectFile}
              disabled={importing}
            >
              <Download size={24} />
              Sélectionner des fichiers
            </button>

            {documents.length > 0 && (
              <>
                <h3 className="text-gray-secondary mb-1">
                  {documents.length} fichier(s) sélectionné(s):
                </h3>

                <div className="space-y-2">
                  {documents.map((doc, idx) => (
                    <div key={idx} className="flex justify-between items-center">
                      <button
                        onClick={() => navigate(`/import/preview/${doc.previewToken}`)}
                        className="py-0.5 px-2 text-white bg-blue-400 rounded-lg cursor-pointer hover:bg-blue-500"
                      >
                        {doc.filename}
                      </button>
                      <X
                        onClick={() => handleRemoveSelectedDocument(idx)}
                        className="text-red-400 hover:text-red-500 cursor-pointer"
                      />
                    </div>
                  ))}
                </div>
              </>
            )}

            <button
              className={`w-full text-white bg-blue-400 hover:bg-blue-500 py-3 rounded-lg
            ${documents.length === 0 ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              onClick={handleImport}
              disabled={importing || documents.length === 0}
            >
              {importing
                ? `Importation… ${importProgress.done}/${importProgress.total}`
                : 'Importer les documents'}
            </button>
          </div>
        </div>
        <div className="py-2 rounded-lg bg-white border border-gray-200 ">
          <div className="p-2.5">
            <h2 className="text-xl font-bold">Récemment ajouté</h2>
          </div>
          <div>
            {files.map((doc) => (
              <div key={doc.id} className="py-3 px-2.5 border-t border-border-primary">
                <div className="flex gap-4 ">
                  <File size={32} className="shrink-0 text-black-primary" />
                  <div className="flex justify-between gap-2 items-center w-full">
                    <div className="flex flex-col">
                      <button
                        onClick={() => {
                          navigate(`/documents/${doc.id}/view`)
                        }}
                        className="font-semibold text-black-primary cursor-pointer hover:text-blue-300 leading-tight max-w-[80ch] truncate"
                      >
                        {doc.filename}
                      </button>
                      <div className="text-sm text-gray-secondary">
                        <span>{formatFileSize(doc.size)}</span>
                      </div>
                    </div>
                    <div
                      className="p-2 hover:bg-red-50 text-red-400 rounded-lg cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeleteClick(doc)
                      }}
                    >
                      <Trash2 className="shrink-0" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
