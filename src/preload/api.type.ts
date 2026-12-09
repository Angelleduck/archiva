import type { AuthResult, AuthStatus } from '../main/services/auth/auth.type'
import type {
  DeleteType,
  Document,
  EditDocumentTitleType,
  GetAllType,
  GetDocumentCountType,
  GetRecentType,
  GetStatsType,
  ImportDocumentType,
  SelectedFiles,
  OpenDocumentType,
  SelectFile,
  ViewDocumentType
} from '../main/services/document/document.type'
import type {
  AddDocumentType,
  CreateFolderType,
  CreateSubfolderType,
  DeleteFolderType,
  EditFolderTitleType,
  Folder,
  GetDocumentsNotInFolderType,
  GetFolderCountType,
  GetFolderDocumentsType,
  GetFoldersType,
  GetFolderType,
  RemoveDocumentType
} from '../main/services/folder/folder.type'
import type { GetStoreDataType, UpdatePathType } from '../main/services/store/store.type'

export type AppApi = {
  auth: {
    status: () => Promise<AuthStatus>
    register: (username: string, password: string) => Promise<AuthResult>
    login: (username: string, password: string) => Promise<AuthResult>
    logout: () => Promise<AuthStatus>
  }
  document: {
    selectFile: () => Promise<SelectFile>
    importFile: (documents: SelectedFiles[]) => Promise<ImportDocumentType>
    getAll: (page: number, text: string) => Promise<GetAllType>
    getRecent: () => Promise<GetRecentType>
    open: (id: number) => Promise<OpenDocumentType>
    view: (id: number) => Promise<ViewDocumentType>
    preview: (token: string) => Promise<ViewDocumentType>
    readRange: (handle: string, begin: number, end: number) => Promise<Uint8Array>
    closeView: (handle: string) => Promise<void>
    delete: (data: Document[] | Document) => Promise<DeleteType>
    editDocumentTitle: (id: number, title: string) => Promise<EditDocumentTitleType>
    stats: () => Promise<GetStatsType>
    getDocumentCount: (searchText: string) => Promise<GetDocumentCountType>
  }
  folder: {
    getRootFolders: (page: number, text: string) => Promise<GetFoldersType>
    get: (id: string) => Promise<GetFolderType>
    getSubfolders: (id: string, page: number, text: string) => Promise<GetFoldersType>
    editFolderTitle: (folder: Folder, title: string) => Promise<EditFolderTitleType>
    getDocuments: (id: string, page: number, text: string) => Promise<GetFolderDocumentsType>
    create: (name: string) => Promise<CreateFolderType>
    createSubfolder: (parentId: number, name: string) => Promise<CreateSubfolderType>
    delete: (folder: Folder) => Promise<DeleteFolderType>
    addDocument: (folderId: number, documentId: number) => Promise<AddDocumentType>
    removeDocument: (folderId: number, documentId: number) => Promise<RemoveDocumentType>
    getFolderCount: (searchText: string) => Promise<GetFolderCountType>
    getSubfolderCount: (id: number, text: string) => Promise<GetFolderCountType>
    getDocumentsNotInFolder: (
      folderId: number,
      page: number,
      text: string
    ) => Promise<GetDocumentsNotInFolderType>
    countDocumentNotInFolder: (id: number, text: string) => Promise<GetFolderCountType>
  }
  store: {
    get: () => Promise<GetStoreDataType>
    update: () => Promise<UpdatePathType>
  }
}
