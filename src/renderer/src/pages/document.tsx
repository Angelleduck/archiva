import { usePaginatedData } from '@renderer/hooks/use-paginated-data'
import { DOCUMENT_PAGE_SIZE } from '../../../shared/pagination'
import { getColumns } from '@renderer/components/document/columns'
import { DataTable } from '@renderer/components/document/data-table'
import { RenameModal } from '@renderer/components/document/modal/rename'
import { DeleteModal } from '@renderer/components/document/modal/delete'
import { Paginate } from '@renderer/components/paginate'
import { Glass } from '@renderer/components/svg/glass'
import { useCallback, useState } from 'react'
import type { LibraryDocument } from '../../../shared/documents'
import { useDebounce } from 'use-debounce'
import toast from 'react-hot-toast'

export default function Document(): React.JSX.Element | null {
  const [documentToRename, setDocumentToRename] = useState<LibraryDocument | null>(null)
  const [documentToDelete, setDocumentToDelete] = useState<LibraryDocument | null>(null)

  const [text, setText] = useState('')
  const [value] = useDebounce(text, 400)

  const loadPage = useCallback(
    async (page: number) => {
      const [documents, count] = await Promise.all([
        window.api.document.getAll(page, value),
        window.api.document.getDocumentCount(value)
      ])
      if (!documents.success || !count.success) throw new Error('Chargement impossible')
      return { items: documents.data, total: count.data }
    },
    [value]
  )
  const {
    items: documents,
    isLoading,
    page,
    setPage,
    totalPages,
    refresh
  } = usePaginatedData({
    loadPage,
    pageSize: DOCUMENT_PAGE_SIZE,
    errorMessage: 'Impossible de charger les documents.'
  })

  const handlePageUpdate = (selectedPage: number): void => {
    setPage(selectedPage)
  }

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>): void => {
    e.preventDefault()
    setPage(1)
    refresh()
  }

  const handleRefresh = (deletedCount = 0): void => {
    if (deletedCount > 0 && documents.length <= deletedCount && page > 1) {
      setPage(page - 1)
    } else {
      refresh()
    }
  }

  const handleRename = async (id: number, filename: string): Promise<boolean> => {
    try {
      const result = await window.api.document.renameDocument(id, filename)
      if (!result.success) {
        toast.error(result.message || 'Impossible de renommer ce document.')
        return false
      }
      if (result.message) toast(result.message, { icon: '⚠️' })
      else toast.success('Document renommé.')
      handleRefresh()
      return true
    } catch {
      toast.error('Impossible de renommer ce document.')
      return false
    }
  }

  const handleDelete = async (document: LibraryDocument): Promise<boolean> => {
    try {
      const result = await window.api.document.delete(document)
      if (!result.success) {
        toast.error(result.message || 'Impossible de supprimer ce document.')
        return false
      }
      toast.success(result.message || 'Document supprimé.')
      if (result.warning) toast(result.warning, { icon: '⚠️' })
      handleRefresh(1)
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
            onRefresh={handleRefresh}
          />
        </div>

        <Paginate onPageUpdate={handlePageUpdate} page={page} totalPages={totalPages} />
      </div>
    </>
  )
}
