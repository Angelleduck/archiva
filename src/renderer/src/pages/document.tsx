import { usePaginatedData } from '@renderer/hooks/use-paginated-data'
import { DOCUMENT_PAGE_SIZE } from '../../../shared/pagination'
import { getColumns } from '@renderer/components/document/columns'
import { DataTable } from '@renderer/components/document/data-table'
import { RenameModal } from '@renderer/components/document/modal/rename'
import { DeleteModal } from '@renderer/components/document/modal/delete'
import { Paginate } from '@renderer/components/paginate'
import { Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { LibraryDocument } from '../../../shared/documents'
import { useDebounce } from 'use-debounce'
import toast from 'react-hot-toast'

export default function Document(): React.JSX.Element {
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
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-medium text-black-primary">Documents</h1>
          <p className="text-sm text-gray-secondary">
            Retrouvez et gérez les PDF de votre bibliothèque.
          </p>
        </header>
        <form
          onSubmit={handleSubmit}
          role="search"
          className="flex w-full items-center gap-3 rounded-lg border border-border-primary bg-white
            px-3.5 focus-within:ring-2 focus-within:ring-blue-400"
        >
          <Search size={18} className="shrink-0 text-gray-secondary" aria-hidden="true" />
          <label htmlFor="document-search" className="sr-only">
            Rechercher un document
          </label>
          <input
            id="document-search"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setPage(1)
            }}
            type="search"
            placeholder="Rechercher un document"
            className="min-w-0 w-full py-2.5 text-sm text-black-primary placeholder:text-gray-secondary
              focus-visible:outline-none"
          />
        </form>

        <DataTable
          key={`${page}:${value}`}
          columns={getColumns({ onRename: setDocumentToRename, onDelete: setDocumentToDelete })}
          data={documents}
          isLoading={isLoading}
          emptyMessage={
            value
              ? 'Aucun document ne correspond à votre recherche.'
              : 'Aucun document importé pour le moment.'
          }
          onRefresh={handleRefresh}
        />

        <Paginate onPageUpdate={handlePageUpdate} page={page} totalPages={totalPages} />
      </div>
    </>
  )
}
