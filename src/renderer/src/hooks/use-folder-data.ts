import { DOCUMENT_PAGE_SIZE, SUBFOLDER_PAGE_SIZE } from '../../../shared/pagination'
import { useEffect, useState } from 'react'
import type { LibraryDocument, LibraryFolder } from '../../../shared/folders'
import toast from 'react-hot-toast'

interface FolderData {
  folderDocuments: LibraryDocument[]
  documentCount: number
  documentPage: number
  documentTotalPages: number
  setDocumentPage: React.Dispatch<React.SetStateAction<number>>
  folder: LibraryFolder | undefined
  subfolders: LibraryFolder[]
  refresh: () => void
  isLoading: boolean
  setSubfolders: React.Dispatch<React.SetStateAction<LibraryFolder[]>>
  page: number
  handlePageUpdate: (page: number) => void
  totalPages: number
  setPage: React.Dispatch<React.SetStateAction<number>>
}

export function useFolderData(
  folderId: string | undefined,
  text: string,
  documentSearch: string
): FolderData {
  const [folderDocuments, setFolderDocuments] = useState<LibraryDocument[]>([])
  const [documentCount, setDocumentCount] = useState(0)
  const [documentPage, setDocumentPage] = useState(1)
  const [documentTotalPages, setDocumentTotalPages] = useState(0)
  const [folder, setFolder] = useState<LibraryFolder>()
  const [subfolders, setSubfolders] = useState<LibraryFolder[]>([])
  const [refreshKey, setRefreshKey] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)

  useEffect(() => {
    let active = true
    async function getFolderDocuments(folderId: string | undefined, text: string): Promise<void> {
      try {
        if (!folderId) return
        const [documentResult, folderResult, children, allPages] = await Promise.all([
          window.api.folder.getDocuments(folderId, documentPage, documentSearch),
          window.api.folder.get(folderId),
          window.api.folder.getSubfolders(folderId, page, text),
          window.api.folder.getSubfolderCount(Number(folderId), text)
        ])
        if (!active) return
        if (
          !documentResult.success ||
          !folderResult.success ||
          !children.success ||
          !allPages.success
        ) {
          throw new Error('Chargement impossible')
        }
        const pages = Math.ceil(allPages.data / SUBFOLDER_PAGE_SIZE)
        const documentPages = Math.ceil(documentResult.total / DOCUMENT_PAGE_SIZE)
        if (documentPage > Math.max(1, documentPages)) setDocumentPage(Math.max(1, documentPages))
        else {
          setFolderDocuments(documentResult.data)
          setDocumentCount(documentResult.total)
          setDocumentTotalPages(documentPages)
        }
        if (page > Math.max(1, pages)) setPage(Math.max(1, pages))
        else {
          setFolder(folderResult.data)
          setSubfolders(children.data)
        }
        setTotalPages(pages)
      } catch {
        if (active) {
          setFolderDocuments([])
          setSubfolders([])
          setDocumentCount(0)
          setDocumentTotalPages(0)
          setTotalPages(0)
          toast.error('Impossible de charger le dossier.')
        }
      } finally {
        if (active) setIsLoading(false)
      }
    }
    void getFolderDocuments(folderId, text)
    return () => {
      active = false
    }
  }, [folderId, refreshKey, page, text, documentPage, documentSearch])

  const handlePageUpdate = (selectedPage: number): void => {
    setPage(selectedPage)
  }

  const refresh = (): void => {
    setRefreshKey((prev) => prev + 1)
  }

  return {
    folderDocuments,
    documentCount,
    documentPage,
    documentTotalPages,
    setDocumentPage,
    folder,
    subfolders,
    refresh,
    isLoading,
    setSubfolders,
    page,
    handlePageUpdate,
    totalPages,
    setPage
  }
}
