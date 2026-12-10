import { useCallback, useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import toast from 'react-hot-toast'

interface PageData<T> {
  items: T[]
  total: number
}

interface PaginatedDataOptions<T> {
  loadPage: (page: number) => Promise<PageData<T>>
  pageSize: number
  errorMessage: string
}

interface PaginatedData<T> {
  items: T[]
  setItems: Dispatch<SetStateAction<T[]>>
  isLoading: boolean
  page: number
  setPage: Dispatch<SetStateAction<number>>
  totalPages: number
  refresh: () => void
}

// Callers supply a stable loadPage callback whose dependencies describe the query.
// A cancelled effect cannot overwrite the next page or search results.
export function usePaginatedData<T>({
  loadPage,
  pageSize,
  errorMessage
}: PaginatedDataOptions<T>): PaginatedData<T> {
  const [items, setItems] = useState<T[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = useCallback(() => setRefreshKey((value) => value + 1), [])

  useEffect(() => {
    let active = true
    async function load(): Promise<void> {
      try {
        const result = await loadPage(page)
        if (!active) return
        const pages = Math.ceil(result.total / pageSize)
        if (page > Math.max(1, pages)) setPage(Math.max(1, pages))
        else setItems(result.items)
        setTotalPages(pages)
      } catch {
        if (active) {
          setItems([])
          setTotalPages(0)
          toast.error(errorMessage)
        }
      } finally {
        if (active) setIsLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [loadPage, pageSize, errorMessage, page, refreshKey])

  return { items, setItems, isLoading, page, setPage, totalPages, refresh }
}
