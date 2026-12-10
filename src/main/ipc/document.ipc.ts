import { IPC_CHANNELS } from '../../shared/ipc-channels'
import type DocumentService from '../services/document/document.service'
import { dialog, ipcMain, shell } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'

import type {
  DeleteDocumentsResult,
  LibraryDocument,
  DocumentListResult,
  LibraryStatsResult,
  ImportDocumentsResult,
  SelectedDocumentFile,
  OpenDocumentResult,
  SelectDocumentsResult,
  PdfViewResult
} from '../../shared/documents'

const MAX_RANGE_BYTES = 512 * 1024
const MAX_OPEN_VIEWS = 8
const MAX_CONCURRENT_READS = 16

type PdfView = { filePath: string; length: number; modified: number; inode: number }

export function registerDocumentIpc(
  documentService: DocumentService,
  handle: typeof ipcMain.handle,
  localHandle: typeof ipcMain.handle
): () => void {
  const selectedPreviews = new Map<string, string>()
  const views = new Map<string, PdfView>()
  let generation = 0
  let activeReads = 0
  const closeViews = (): void => {
    generation++
    views.clear()
    selectedPreviews.clear()
  }

  const openPdf = async (filePath: string, filename: string): Promise<PdfViewResult> => {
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

  handle(IPC_CHANNELS.document.selectFile, async (): Promise<SelectDocumentsResult> => {
    const selectionGeneration = generation
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Documents', extensions: ['pdf'] }]
    })
    if (canceled || selectionGeneration !== generation) {
      return { success: false }
    }

    // Selections may outlive the dialog and page. Only explicit cleanup or
    // session closure may revoke files that an import still needs.
    const documents = filePaths.map((item) => {
      const previewToken = randomUUID()
      selectedPreviews.set(previewToken, item)
      return { filename: path.basename(item), path: item, previewToken }
    })
    return { success: true, data: documents }
  })

  // Like closing a PDF view, revoking selection tokens is safe after logout.
  localHandle(IPC_CHANNELS.document.releaseSelection, (_event, tokens: string[]): void => {
    if (!Array.isArray(tokens)) return
    for (const token of tokens) {
      if (typeof token === 'string') selectedPreviews.delete(token)
    }
  })

  handle(
    IPC_CHANNELS.document.importFile,
    async (_event, documents: SelectedDocumentFile[]): Promise<ImportDocumentsResult> => {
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

  handle(IPC_CHANNELS.document.open, async (_event, id: number): Promise<OpenDocumentResult> => {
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

  handle(IPC_CHANNELS.document.view, async (_event, id: number): Promise<PdfViewResult> => {
    const document = documentService.getById(id)
    if (!document) return { success: false, message: 'Document introuvable.' }
    return openPdf(document.path, document.filename)
  })

  handle(IPC_CHANNELS.document.preview, async (_event, token: string): Promise<PdfViewResult> => {
    const filePath = selectedPreviews.get(token)
    if (!filePath) {
      return { success: false, message: 'Sélection expirée. Sélectionnez de nouveau le PDF.' }
    }
    return openPdf(filePath, path.basename(filePath))
  })

  handle(
    IPC_CHANNELS.document.readRange,
    async (_event, viewHandle: string, begin: number, end: number) => {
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
    }
  )

  // Closing a view is safe after logout: it only revokes an opaque handle.
  localHandle(IPC_CHANNELS.document.closeView, (_event, viewHandle: string): void => {
    if (typeof viewHandle === 'string') views.delete(viewHandle)
  })

  handle(IPC_CHANNELS.document.getAll, (_event, page: number, text: string): DocumentListResult => {
    return documentService.getAll(page, text)
  })

  handle(IPC_CHANNELS.document.getRecent, (): DocumentListResult => {
    return documentService.getRecent()
  })

  handle(
    IPC_CHANNELS.document.delete,
    (_event, data: LibraryDocument[] | LibraryDocument): Promise<DeleteDocumentsResult> => {
      if (Array.isArray(data)) {
        return documentService.deleteMultipleFiles(data)
      } else {
        return documentService.deleteSingleFile(data)
      }
    }
  )

  handle(IPC_CHANNELS.document.stats, (): LibraryStatsResult => {
    return documentService.getStats()
  })

  handle(
    IPC_CHANNELS.document.renameDocument,
    async (_event, documentId: number, filename: string) => {
      return documentService.renameDocument(documentId, filename)
    }
  )

  handle(IPC_CHANNELS.document.getDocumentCount, (_event, text: string) => {
    return documentService.getAllDocumentCount(text)
  })
  return closeViews
}
