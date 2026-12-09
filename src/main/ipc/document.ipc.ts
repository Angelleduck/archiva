import type DocumentService from '../services/document/document.service'
import { dialog, ipcMain, shell } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'

import type {
  DeleteType,
  Document,
  GetAllType,
  GetRecentType,
  GetStatsType,
  ImportDocumentType,
  SelectedFiles,
  OpenDocumentType,
  SelectFile,
  ViewDocumentType
} from '../services/document/document.type'

const MAX_RANGE_BYTES = 512 * 1024
const MAX_OPEN_VIEWS = 8
const MAX_CONCURRENT_READS = 16

type PdfView = { filePath: string; length: number; modified: number; inode: number }

export function registerDocumentIpc(
  documentService: DocumentService,
  handle: typeof ipcMain.handle,
  localHandle: typeof ipcMain.handle
): () => void {
  let selectedPreviews = new Map<string, string>()
  const views = new Map<string, PdfView>()
  let generation = 0
  let activeReads = 0
  const closeViews = (): void => {
    generation++
    views.clear()
    selectedPreviews.clear()
  }

  const openPdf = async (filePath: string, filename: string): Promise<ViewDocumentType> => {
    if (!filename.toLowerCase().endsWith('.pdf')) {
      return { success: false, message: 'Ce document n’est pas un PDF.' }
    }
    const openedInGeneration = generation
    try {
      const stat = await fs.promises.stat(filePath)
      if (!stat.isFile() || !Number.isSafeInteger(stat.size) || stat.size === 0) {
        return { success: false, message: 'Fichier PDF introuvable ou illisible.' }
      }
      if (openedInGeneration !== generation) {
        return { success: false, message: 'La session de lecture a été fermée.' }
      }
      if (views.size >= MAX_OPEN_VIEWS) {
        return {
          success: false,
          message: 'Trop de documents ouverts. Fermez un aperçu et réessayez.'
        }
      }
      const viewHandle = randomUUID()
      views.set(viewHandle, {
        filePath,
        length: stat.size,
        modified: stat.mtimeMs,
        inode: stat.ino
      })
      return { success: true, filename, length: stat.size, handle: viewHandle }
    } catch {
      return { success: false, message: 'Fichier PDF introuvable ou illisible.' }
    }
  }

  handle('document:select-files', async (): Promise<SelectFile> => {
    const selectionGeneration = generation
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Documents', extensions: ['pdf'] }]
    })
    if (canceled || selectionGeneration !== generation) {
      return { success: false }
    }

    selectedPreviews = new Map()
    const documents = filePaths.map((item) => {
      const previewToken = randomUUID()
      selectedPreviews.set(previewToken, item)
      return { filename: path.basename(item), path: item, previewToken }
    })
    return { success: true, data: documents }
  })

  handle(
    'document:import',
    async (_event, documents: SelectedFiles[]): Promise<ImportDocumentType> => {
      const filesNotImported: string[] = []
      if (!Array.isArray(documents) || documents.length > 100) {
        return { filesNotImported: ['Sélection invalide'] }
      }
      const seen = new Set<string>()
      for (const document of documents) {
        const token = document?.previewToken
        const filePath = typeof token === 'string' ? selectedPreviews.get(token) : undefined
        if (!filePath || seen.has(token)) {
          filesNotImported.push('Sélection expirée ou invalide')
          continue
        }
        seen.add(token)
        const filename = path.basename(filePath)
        const result = await documentService.addFile({ filename, originalPath: filePath })
        if (!result.success) filesNotImported.push(result.fileNotImported || filename)
      }
      return { filesNotImported }
    }
  )

  handle('document:open', async (_event, id: number): Promise<OpenDocumentType> => {
    try {
      const document = documentService.getById(id)
      if (!document || !fs.existsSync(document.path)) {
        return {
          success: false,
          message: 'Impossible d’ouvrir le fichier. Supprimez-le et réimportez-le.'
        }
      }
      const error = await shell.openPath(document.path)
      if (error) return { success: false, message: `Impossible d’ouvrir le fichier : ${error}` }
      return { success: true }
    } catch {
      return { success: false, message: 'Impossible d’ouvrir le fichier.' }
    }
  })

  handle('document:view', async (_event, id: number): Promise<ViewDocumentType> => {
    const document = documentService.getById(id)
    if (!document) return { success: false, message: 'Document introuvable.' }
    return openPdf(document.path, document.filename)
  })

  handle('document:preview', async (_event, token: string): Promise<ViewDocumentType> => {
    const filePath = selectedPreviews.get(token)
    if (!filePath) {
      return { success: false, message: 'Sélection expirée. Sélectionnez de nouveau le PDF.' }
    }
    return openPdf(filePath, path.basename(filePath))
  })

  handle('document:read-range', async (_event, viewHandle: string, begin: number, end: number) => {
    const view = typeof viewHandle === 'string' ? views.get(viewHandle) : undefined
    if (
      !view ||
      !Number.isSafeInteger(begin) ||
      !Number.isSafeInteger(end) ||
      begin < 0 ||
      end <= begin ||
      end > view.length ||
      end - begin > MAX_RANGE_BYTES ||
      activeReads >= MAX_CONCURRENT_READS
    ) {
      throw new Error('Plage de lecture PDF invalide.')
    }
    activeReads++
    try {
      const file = await fs.promises.open(view.filePath, 'r')
      let data: Buffer
      try {
        const before = await file.stat()
        if (
          !before.isFile() ||
          before.size !== view.length ||
          before.mtimeMs !== view.modified ||
          before.ino !== view.inode
        ) {
          throw new Error('Le fichier PDF a changé. Ouvrez-le de nouveau.')
        }
        data = Buffer.allocUnsafe(end - begin)
        const { bytesRead } = await file.read(data, 0, data.length, begin)
        const after = await file.stat()
        if (
          bytesRead !== data.length ||
          after.size !== view.length ||
          after.mtimeMs !== view.modified ||
          after.ino !== view.inode
        ) {
          throw new Error('Le fichier PDF a changé ou la session de lecture a été fermée.')
        }
      } finally {
        await file.close()
      }
      if (views.get(viewHandle) !== view) throw new Error('La session de lecture a été fermée.')
      return data
    } finally {
      activeReads--
    }
  })

  // Closing a view is safe after logout: it only revokes an opaque handle.
  localHandle('document:close-view', (_event, viewHandle: string): void => {
    if (typeof viewHandle === 'string') views.delete(viewHandle)
  })

  handle('document:get-all', (_event, offset: number, text: string): GetAllType => {
    return documentService.getAll(offset, text)
  })

  handle('document:get-recentFiles', (): GetRecentType => {
    return documentService.getRecent()
  })

  handle('document:delete-file', (_event, data: Document[] | Document): Promise<DeleteType> => {
    if (Array.isArray(data)) {
      return documentService.deleteMultipleFiles(data)
    } else {
      return documentService.deleteSingleFile(data)
    }
  })

  handle('document:get-stats', (): GetStatsType => {
    return documentService.getStats()
  })

  handle('document:edit-title', async (_event, folderId: number, title: string) => {
    return documentService.editDocumentTitle(folderId, title)
  })

  handle('document:count-all', (_event, text: string) => {
    return documentService.getAllDocumentCount(text)
  })
  return closeViews
}
