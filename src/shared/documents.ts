import type { DataResult, OperationResult } from './result'

export interface LibraryDocument {
  id: number
  filename: string
  path: string
  size: number
  created_at: string
}

export interface LibraryStats {
  total_file: number
  total_folder: number
  total_size: number
}

export interface SelectedDocumentFile {
  filename: string
  path: string
  previewToken: string
}

export interface ImportDocumentInput {
  filename: string
  originalPath: string
}

export type ImportFileResult = OperationResult & { fileNotImported?: string }
export type DocumentListResult = DataResult<LibraryDocument[]>
export type DeleteDocumentsResult = OperationResult & { warning?: string }
export type OpenDocumentResult = OperationResult
export type RenameDocumentResult = OperationResult
export type SelectDocumentsResult = DataResult<SelectedDocumentFile[]>
export type LibraryStatsResult = DataResult<LibraryStats>
export type DocumentCountResult = DataResult<number>
export type ImportDocumentsResult = { filesNotImported: string[] }
export type PdfViewResult =
  | { success: true; handle: string; filename: string; length: number }
  | { success: false; message: string }
