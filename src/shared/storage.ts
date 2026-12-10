import type { OperationResult } from './result'

export type StorageLocationResult =
  { success: true; data: string; warning?: string } | { success: false }

export type MoveStorageResult =
  { success: true; path: string; warning?: string } | { success: false; message: string } | null

export type OpenStorageFolderResult = OperationResult
