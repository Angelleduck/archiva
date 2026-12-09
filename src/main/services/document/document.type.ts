interface AddFileProps {
  filename: string
  originalPath: string
}

interface Document {
  id: number
  filename: string
  path: string
  size: number
  created_at: string
}
interface StatsType {
  total_file: number
  total_folder: number
  total_size: number
}

interface ImportFileType {
  filename: string
  path: string
}
type SelectedFiles = ImportFileType & { previewToken: string }
type AddFileType = { success: boolean; message?: string; fileNotImported?: string }
type GetAllType = { success: true; data: Document[] } | { success: false; message?: string }
type GetRecentType = GetAllType
type DeleteType = { success: boolean; message?: string; warning?: string }
type OpenDocumentType = { success: boolean; message?: string }
type ViewDocumentType =
  | { success: true; handle: string; filename: string; length: number }
  | { success: false; message: string }
type SelectFile = { success: true; data: SelectedFiles[] } | { success: false; message?: string }
type GetStatsType = { success: true; data: StatsType } | { success: false; message?: string }
type EditDocumentTitleType = { success: boolean; message?: string }
type GetDocumentCountType = { success: true; data: number } | { success: false }
type ImportDocumentType = { filesNotImported: string[] }

export type {
  ImportFileType,
  AddFileProps,
  AddFileType,
  GetAllType,
  GetRecentType,
  DeleteType,
  Document,
  OpenDocumentType,
  ViewDocumentType,
  SelectFile,
  SelectedFiles,
  GetStatsType,
  EditDocumentTitleType,
  GetDocumentCountType,
  ImportDocumentType
}
