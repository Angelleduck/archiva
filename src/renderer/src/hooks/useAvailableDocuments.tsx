import { useEffect, useState } from 'react'
import type { Document } from 'src/main/services/document/document.type'
import toast from 'react-hot-toast'

interface useAvailableDocumentsType {
  documentsNotInFolder: Document[]
  isLoading: boolean
  handlePageUpdate: (page: number) => void
  page: number
  totalPages: number
  setPage: React.Dispatch<React.SetStateAction<number>>
  refetch: () => void
}

export function useAvailableDocuments(
  folderId: number,
  searchTerm: string
): useAvailableDocumentsType {
  const [documentsNotInFolder, setDocumentsNotInFolder] = useState<Document[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [trigger, setTrigger] = useState(0)

  useEffect(() => {
    let active = true
    async function getAlldocument(): Promise<void> {
      try {
        const [result, allPages] = await Promise.all([
          window.api.folder.getDocumentsNotInFolder(folderId, page, searchTerm),
          window.api.folder.countDocumentNotInFolder(folderId, searchTerm)
        ])
        if (!active) return
        if (!result.success || !allPages.success) throw new Error('Chargement impossible')
        const pages = Math.ceil(allPages.data / 20)
        if (page > Math.max(1, pages)) setPage(Math.max(1, pages))
        else setDocumentsNotInFolder(result.data)
        setTotalPages(pages)
      } catch {
        if (active) {
          setDocumentsNotInFolder([])
          setTotalPages(0)
          toast.error('Impossible de charger les documents disponibles.')
        }
      } finally {
        if (active) setIsLoading(false)
      }
    }
    void getAlldocument()
    return () => {
      active = false
    }
  }, [folderId, page, trigger, searchTerm])

  const handlePageUpdate = (selectedPage: number): void => {
    setPage(selectedPage)
  }

  const refetch = (): void => {
    setTrigger((prev) => prev + 1)
  }

  return { documentsNotInFolder, isLoading, handlePageUpdate, page, totalPages, setPage, refetch }
}
