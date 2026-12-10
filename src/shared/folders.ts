import type { LibraryDocument } from './documents'
import type { DataResult, OperationResult } from './result'

export type { LibraryDocument } from './documents'

export interface LibraryFolder {
  id: number
  name: string
  created_at: string
}

export type FolderMutationResult = OperationResult
export type FolderListResult = DataResult<LibraryFolder[]>
export type FolderResult = DataResult<LibraryFolder | undefined>
export type AvailableDocumentsResult = DataResult<LibraryDocument[]>
export type FolderCountResult = DataResult<number>
export type FolderDocumentsResult =
  { success: true; data: LibraryDocument[]; total: number } | { success: false; message?: string }
