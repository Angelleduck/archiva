import type { AuthResult, AuthStatus } from './auth'
import type {
  DeleteDocumentsResult,
  LibraryDocument,
  RenameDocumentResult,
  DocumentListResult,
  DocumentCountResult,
  LibraryStatsResult,
  ImportDocumentsResult,
  SelectedDocumentFile,
  OpenDocumentResult,
  SelectDocumentsResult,
  PdfViewResult
} from './documents'
import type {
  FolderMutationResult,
  LibraryFolder,
  AvailableDocumentsResult,
  FolderCountResult,
  FolderDocumentsResult,
  FolderListResult,
  FolderResult
} from './folders'
import type { StorageLocationResult, MoveStorageResult, OpenStorageFolderResult } from './storage'

export type AppApi = {
  auth: {
    status: () => Promise<AuthStatus>
    register: (username: string, password: string) => Promise<AuthResult>
    login: (username: string, password: string) => Promise<AuthResult>
    logout: () => Promise<AuthStatus>
  }
  document: {
    selectFile: () => Promise<SelectDocumentsResult>
    releaseSelection: (tokens: string[]) => Promise<void>
    importFile: (documents: SelectedDocumentFile[]) => Promise<ImportDocumentsResult>
    getAll: (page: number, text: string) => Promise<DocumentListResult>
    getRecent: () => Promise<DocumentListResult>
    open: (id: number) => Promise<OpenDocumentResult>
    view: (id: number) => Promise<PdfViewResult>
    preview: (token: string) => Promise<PdfViewResult>
    readRange: (handle: string, begin: number, end: number) => Promise<Uint8Array>
    closeView: (handle: string) => Promise<void>
    delete: (data: LibraryDocument[] | LibraryDocument) => Promise<DeleteDocumentsResult>
    renameDocument: (id: number, title: string) => Promise<RenameDocumentResult>
    stats: () => Promise<LibraryStatsResult>
    getDocumentCount: (searchText: string) => Promise<DocumentCountResult>
  }
  folder: {
    getRootFolders: (page: number, text: string) => Promise<FolderListResult>
    get: (id: string) => Promise<FolderResult>
    getSubfolders: (id: string, page: number, text: string) => Promise<FolderListResult>
    renameFolder: (folder: LibraryFolder, title: string) => Promise<FolderMutationResult>
    getDocuments: (id: string, page: number, text: string) => Promise<FolderDocumentsResult>
    create: (name: string) => Promise<FolderMutationResult>
    createSubfolder: (parentId: number, name: string) => Promise<FolderMutationResult>
    delete: (folder: LibraryFolder) => Promise<FolderMutationResult>
    addDocument: (folderId: number, documentId: number) => Promise<FolderMutationResult>
    removeDocument: (folderId: number, documentId: number) => Promise<FolderMutationResult>
    getFolderCount: (searchText: string) => Promise<FolderCountResult>
    getSubfolderCount: (id: number, text: string) => Promise<FolderCountResult>
    getDocumentsNotInFolder: (
      folderId: number,
      page: number,
      text: string
    ) => Promise<AvailableDocumentsResult>
    countDocumentsNotInFolder: (id: number, text: string) => Promise<FolderCountResult>
  }
  store: {
    get: () => Promise<StorageLocationResult>
    update: () => Promise<MoveStorageResult>
    openFolder: () => Promise<OpenStorageFolderResult>
  }
}
