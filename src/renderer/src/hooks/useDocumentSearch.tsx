import { useMemo, useState } from 'react'
import type { FolderDocuments } from 'src/main/services/folder/folder.type'
import { useDebounce } from 'use-debounce'

interface useDocumentSearchType {
  filteredDocuments: FolderDocuments[]
  setText: (value: string) => void
}

export function useDoucmentSearch(folderDocuments: FolderDocuments[]): useDocumentSearchType {
  const [text, setText] = useState('')
  const [value] = useDebounce(text, 400)

  // Memoize filtering for performance with large datasets
  const filteredDocuments = useMemo(() => {
    if (value.length < 2) {
      return folderDocuments
    }

    return folderDocuments.filter((doc) => {
      return doc.filename.toLowerCase().includes(value.toLowerCase())
    })
  }, [folderDocuments, value])

  return { filteredDocuments, setText }
}
