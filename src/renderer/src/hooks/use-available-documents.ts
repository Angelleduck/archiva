import { useCallback } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { LibraryDocument } from '../../../shared/documents'
import { DOCUMENT_PAGE_SIZE } from '../../../shared/pagination'
import { usePaginatedData } from './use-paginated-data'

interface AvailableDocumentsData {
  availableDocuments: LibraryDocument[]
  isLoading: boolean
  handlePageUpdate: (page: number) => void
  page: number
  totalPages: number
  setPage: Dispatch<SetStateAction<number>>
  refresh: () => void
}

export function useAvailableDocuments(
  folderId: number,
  searchTerm: string
): AvailableDocumentsData {
  const loadPage = useCallback(
    async (page: number) => {
      const [documents, count] = await Promise.all([
        window.api.folder.getDocumentsNotInFolder(folderId, page, searchTerm),
        window.api.folder.countDocumentsNotInFolder(folderId, searchTerm)
      ])
      if (!documents.success || !count.success) throw new Error('Chargement impossible')
      return { items: documents.data, total: count.data }
    },
    [folderId, searchTerm]
  )
  const { items, isLoading, page, setPage, totalPages, refresh } = usePaginatedData({
    loadPage,
    pageSize: DOCUMENT_PAGE_SIZE,
    errorMessage: 'Impossible de charger les documents disponibles.'
  })
  return {
    availableDocuments: items,
    isLoading,
    page,
    setPage,
    totalPages,
    handlePageUpdate: setPage,
    refresh: refresh
  }
}
