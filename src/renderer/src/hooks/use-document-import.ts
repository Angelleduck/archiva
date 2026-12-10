import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import type { SelectedDocumentFile } from '../../../shared/documents'

export interface DocumentImportState {
  selectedFiles: SelectedDocumentFile[]
  importing: boolean
  selecting: boolean
  importProgress: { done: number; total: number }
  completedImports: number
  selectFiles: () => Promise<void>
  importFiles: () => Promise<void>
  removeSelectedFile: (token: string) => void
}

function releaseSelection(files: SelectedDocumentFile[]): void {
  if (files.length === 0) return
  void window.api.document
    .releaseSelection(files.map((file) => file.previewToken))
    .catch((error) => console.error('Failed to release document selection', error))
}

// Owned by RootLayout: navigating between child routes must not restart a job.
export function useDocumentImport(): DocumentImportState {
  const [selectedFiles, setSelectedFiles] = useState<SelectedDocumentFile[]>([])
  const [importing, setImporting] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 })
  const [completedImports, setCompletedImports] = useState(0)
  const selection = useRef<SelectedDocumentFile[]>([])
  const previewFiles = useRef<SelectedDocumentFile[]>([])
  const busy = useRef(false)
  const lifetime = useRef(0)

  useEffect(() => {
    const currentLifetime = lifetime.current + 1
    lifetime.current = currentLifetime
    return () => {
      // Logout/unmount stops the queue after the current copy completes.
      lifetime.current = currentLifetime + 1
      releaseSelection(previewFiles.current)
    }
  }, [])

  function updateSelection(files: SelectedDocumentFile[]): void {
    selection.current = files
    setSelectedFiles(files)
  }

  async function selectFiles(): Promise<void> {
    if (busy.current) return
    busy.current = true
    setSelecting(true)
    const startedIn = lifetime.current
    try {
      const result = await window.api.document.selectFile()
      if (!result.success) return
      if (startedIn !== lifetime.current) {
        releaseSelection(result.data)
        return
      }
      releaseSelection(previewFiles.current)
      previewFiles.current = result.data
      updateSelection(result.data)
    } catch {
      if (startedIn === lifetime.current) toast.error('Impossible de sélectionner les fichiers.')
    } finally {
      busy.current = false
      if (startedIn === lifetime.current) setSelecting(false)
    }
  }

  async function importFiles(): Promise<void> {
    if (busy.current || selection.current.length === 0) return
    busy.current = true
    const startedIn = lifetime.current
    const batch = [...selection.current]
    const importedTokens = new Set<string>()
    setImporting(true)
    setImportProgress({ done: 0, total: batch.length })
    try {
      for (const [index, document] of batch.entries()) {
        if (startedIn !== lifetime.current) return
        try {
          const { filesNotImported } = await window.api.document.importFile([document])
          if (startedIn !== lifetime.current) return
          if (filesNotImported.length) {
            toast.error(`Impossible d'importer ${document.filename}`)
          } else {
            importedTokens.add(document.previewToken)
          }
        } catch {
          if (startedIn !== lifetime.current) return
          toast.error(`Impossible d'importer ${document.filename}`)
        }
        setImportProgress({ done: index + 1, total: batch.length })
      }
      if (importedTokens.size === batch.length) toast.success('Documents importés')
      // Remove only this job's successful files; failures stay available to retry.
      // Keep this selection's previews until replacement or logout: the user
      // may be opening a preview while its import finishes in the background.
      updateSelection(selection.current.filter((file) => !importedTokens.has(file.previewToken)))
      setCompletedImports((value) => value + 1)
    } finally {
      busy.current = false
      if (startedIn === lifetime.current) setImporting(false)
    }
  }

  function removeSelectedFile(token: string): void {
    if (busy.current) return
    releaseSelection(selection.current.filter((file) => file.previewToken === token))
    previewFiles.current = previewFiles.current.filter((file) => file.previewToken !== token)
    updateSelection(selection.current.filter((file) => file.previewToken !== token))
  }

  return {
    selectedFiles,
    importing,
    selecting,
    importProgress,
    completedImports,
    selectFiles,
    importFiles,
    removeSelectedFile
  }
}
