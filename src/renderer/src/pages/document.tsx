import { getColumns } from '@renderer/components/document/columns'
import { DataTable } from '@renderer/components/document/data-table'
import { RenameModal } from '@renderer/components/document/modal/rename'
import { DeleteModal } from '@renderer/components/document/modal/delete'
// import { DeleteModal } from '@renderer/components/folder/modal/delete'
// import { EditTitleModal } from '@renderer/components/folder/modal/edit-title'
import { Paginate } from '@renderer/components/paginate'
import { Glass } from '@renderer/components/svg/glass'
import { useEffect, useState } from 'react'
import type { Document as DocumentType } from 'src/main/services/document/document.type'
import { useDebounce } from 'use-debounce'
import toast from 'react-hot-toast'

export default function Document(): React.JSX.Element | null {
  const [documents, setDocuments] = useState<DocumentType[]>([])
  // const [showDeleteModal, setShowDeleteModal] = useState(false)
  // const [documentObject, setDocumentObject] = useState({ name: '', id: 0 })
  const [isLoading, setIsLoading] = useState(true)
  // const [showEdidtTitleModal, setShowEditTileModal] = useState(false)
  const [trigger, setTrigger] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [documentToRename, setDocumentToRename] = useState<DocumentType | null>(null)
  const [documentToDelete, setDocumentToDelete] = useState<DocumentType | null>(null)

  const [text, setText] = useState('')
  const [value] = useDebounce(text, 400)

  useEffect(() => {
    let active = true
    async function getAlldocument(): Promise<void> {
      try {
        const [allDocument, allPages] = await Promise.all([
          window.api.document.getAll(page, value),
          window.api.document.getDocumentCount(value)
        ])
        if (!active) return
        if (!allDocument.success || !allPages.success) throw new Error('Chargement impossible')
        const pages = Math.ceil(allPages.data / 20)
        if (page > Math.max(1, pages)) {
          setPage(Math.max(1, pages))
        } else {
          setDocuments(allDocument.data)
        }
        setTotalPages(pages)
      } catch {
        if (active) {
          setDocuments([])
          setTotalPages(0)
          toast.error('Impossible de charger les documents.')
        }
      } finally {
        if (active) setIsLoading(false)
      }
    }
    void getAlldocument()
    return () => {
      active = false
    }
  }, [trigger, page, value])

  // const handleDeleteFile = async (id: number): Promise<void> => {
  //   // await window.api.document.delete(id)

  //   // if (documents.length === 1 && page > 1) {
  //   //   setPage((page) => page - 1)
  //   // } else {
  //   //   setTrigger((prev) => prev + 1)
  //   }

  //   handleCloseDeleteModal()
  // }

  // const handleCloseDeleteModal = (): void => {
  //   setShowDeleteModal(false)
  // }

  // const handleCloseEditTitleModal = (): void => {
  //   setShowEditTileModal(false)
  // }

  // const handleEdit = async (id: number, title: string): Promise<void> => {
  //   const result = await window.api.document.editDocumentTitle(id, title)

  //   if (result.success) {
  //     setDocuments((prev) =>
  //       prev.map((document) => (document.id === id ? { ...document, filename: title } : document))
  //     )
  //   }
  //   handleCloseEditTitleModal()
  // }

  const handlePageUpdate = (selectedPage: number): void => {
    setPage(selectedPage)
  }

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>): void => {
    e.preventDefault()
    setPage(1)
    setTrigger((prev) => prev + 1)
  }

  const handleTrigger = (deletedCount = 0): void => {
    if (deletedCount > 0 && documents.length <= deletedCount && page > 1) {
      setPage(page - 1)
    } else {
      setTrigger((prev) => prev + 1)
    }
  }

  const handleRename = async (id: number, filename: string): Promise<boolean> => {
    try {
      const result = await window.api.document.editDocumentTitle(id, filename)
      if (!result.success) {
        toast.error(result.message || 'Impossible de renommer ce document.')
        return false
      }
      if (result.message) toast(result.message, { icon: '⚠️' })
      else toast.success('Document renommé.')
      handleTrigger()
      return true
    } catch {
      toast.error('Impossible de renommer ce document.')
      return false
    }
  }

  const handleDelete = async (document: DocumentType): Promise<boolean> => {
    try {
      const result = await window.api.document.delete(document)
      if (!result.success) {
        toast.error(result.message || 'Impossible de supprimer ce document.')
        return false
      }
      toast.success(result.message || 'Document supprimé.')
      if (result.warning) toast(result.warning, { icon: '⚠️' })
      handleTrigger(1)
      return true
    } catch {
      toast.error('Impossible de supprimer ce document.')
      return false
    }
  }

  if (isLoading) return null

  return (
    <>
      {documentToRename && (
        <RenameModal
          document={documentToRename}
          onClose={() => setDocumentToRename(null)}
          onRename={handleRename}
        />
      )}
      {documentToDelete && (
        <DeleteModal
          doc={documentToDelete}
          onCloseModal={() => setDocumentToDelete(null)}
          onDelete={handleDelete}
        />
      )}
      <div>
        <form
          onSubmit={handleSubmit}
          className="px-3 border-2 border-border-primary rounded-lg bg-white
        relative flex items-center gap-3 focus-within:border-blue-300 mb-2"
        >
          <Glass className="w-5 h-5 text-gray-400" />
          <input
            onChange={(e) => {
              setText(e.target.value)
              setPage(1)
            }}
            type="text"
            placeholder="Rechercher par nom"
            className="w-full py-3"
          />
        </form>

        <div className="container mx-auto py-3">
          <DataTable
            key={`${page}:${value}`}
            columns={getColumns({ onRename: setDocumentToRename, onDelete: setDocumentToDelete })}
            data={documents}
            onTrigger={handleTrigger}
          />
        </div>

        <Paginate onPageUpdate={handlePageUpdate} page={page} totalPages={totalPages} />
      </div>
    </>
  )
}
