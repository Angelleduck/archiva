import type { Document } from '../document/document.type'

interface Folder {
  id: number
  name: string
  created_at: string
}
type FolderDocuments = Document
type CreateFolderType = { success: boolean; message?: string }
type CreateSubfolderType = CreateFolderType
type GetFoldersType = { success: true; data: Folder[] } | { success: false; message?: string }
type GetFolderType =
  { success: true; data: Folder | undefined } | { success: false; message?: string }

type GetFolderDocumentsType =
  { success: true; data: FolderDocuments[]; total: number } | { success: false; message?: string }
type GetDocumentsNotInFolderType =
  { success: true; data: FolderDocuments[] } | { success: false; message?: string }

type DeleteFolderType = { success: boolean; message?: string }

type AddDocumentType = { success: boolean; message?: string }
type RemoveDocumentType = { success: boolean; message?: string }
type EditFolderTitleType = { success: boolean; message?: string }
type GetFolderCountType = { success: true; data: number } | { success: false }
export type {
  CreateFolderType,
  GetFoldersType,
  Folder,
  GetFolderType,
  FolderDocuments,
  GetFolderDocumentsType,
  DeleteFolderType,
  AddDocumentType,
  RemoveDocumentType,
  CreateSubfolderType,
  EditFolderTitleType,
  GetFolderCountType,
  GetDocumentsNotInFolderType
}
