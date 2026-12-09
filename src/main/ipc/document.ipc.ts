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

export function registerDocumentIpc(
  documentService: DocumentService,
  handle: typeof ipcMain.handle
): void {
  let selectedPreviews = new Map<string, string>()
  handle('document:select-files', async (): Promise<SelectFile> => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Documents', extensions: ['pdf'] }]
    })
    if (canceled) {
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
    return readPdf(document.path, document.filename)
  })

  handle('document:preview', async (_event, token: string): Promise<ViewDocumentType> => {
    const filePath = selectedPreviews.get(token)
    if (!filePath) {
      return { success: false, message: 'Sélection expirée. Sélectionnez de nouveau le PDF.' }
    }
    return readPdf(filePath, path.basename(filePath))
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
}

async function readPdf(filePath: string, filename: string): Promise<ViewDocumentType> {
  try {
    if (!filename.toLowerCase().endsWith('.pdf')) {
      return { success: false, message: 'Ce document n’est pas un PDF.' }
    }
    const data = await fs.promises.readFile(filePath)
    return { success: true, filename, data }
  } catch {
    return { success: false, message: 'Fichier PDF introuvable ou illisible.' }
  }
}
