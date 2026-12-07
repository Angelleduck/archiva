import { ElectronAPI } from '@electron-toolkit/preload'
import type {
  DeleteType,
  Document,
  editDocumentTitleType,
  GetAllType,
  getDocumentCountType,
  GetRecentType,
  GetStatsType,
  ImportDocucmentType,
  ImportFileType,
  OpenDocumentType,
  SelectFile,
  ViewDocumentType
} from '../main/services/document/document.type'
import type {
  AddDocumentType,
  countDocumentNotInFolderType,
  CreateFolderType,
  CreateSubfolderType,
  DeleteFolderType,
  editFolderTitleType,
  Folder,
  GetDocumentsNotInFolderType,
  getFolderCountType,
  GetFolderDocumentsType,
  GetFoldersType,
  GetFolderType,
  RemoveDocumentType
} from '../main/services/folder/folder.type'
import type { getStoreDataType, updatePathType } from 'src/main/services/store/store.type'
import type { AuthResult, AuthStatus } from '../main/services/auth/auth.type'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      auth: {
        status: () => Promise<AuthStatus>
        register: (username: string, password: string) => Promise<AuthResult>
        login: (username: string, password: string) => Promise<AuthResult>
        logout: () => Promise<AuthStatus>
      }
      document: {
        selectFile: () => Promise<SelectFile>
        importFile: (documents: ImportFileType[]) => Promise<ImportDocucmentType>
        getAll: (offset: number, text: string) => Promise<GetAllType>
        getRecent: () => Promise<GetRecentType>
        open: (id: number) => Promise<OpenDocumentType>
        view: (id: number) => Promise<ViewDocumentType>
        preview: (token: string) => Promise<ViewDocumentType>
        delete: (data: Document[] | Document) => Promise<DeleteType>
        editDocumentTitle: (id: number, title: string) => Promise<editDocumentTitleType>
        stats: () => Promise<GetStatsType>
        getDocumentCount: (searchText: string) => Promise<getDocumentCountType>
      }
      folder: {
        getRootFolders: (page: number, text: string) => Promise<GetFoldersType>
        get: (id: string) => Promise<GetFolderType>
        getSubfolders: (id: string, page: number, text: string) => Promise<GetFoldersType>
        editFolderTitle: (folder: Folder, title: string) => Promise<editFolderTitleType>
        getDocuments: (id: string) => Promise<GetFolderDocumentsType>
        create: (name: string) => Promise<CreateFolderType>
        createSubfolder: (parentId: number, name: string) => Promise<CreateSubfolderType>
        delete: (folder: Folder) => Promise<DeleteFolderType>
        addDocument: (folderId: number, documentId: number) => Promise<AddDocumentType>
        removeDocument: (folderId: number, documentId: number) => Promise<RemoveDocumentType>
        getFolderCount: (searchText: string) => Promise<getFolderCountType>
        getSubfolderCount: (id: number, text: string) => Promise<getFolderCountType>
        getDocumentsNotInFolder: (
          folderId: number,
          arg: number,
          text: string
        ) => Promise<GetDocumentsNotInFolderType>
        countDocumentNotInFolder: (
          id: number,
          text: string
        ) => Promise<countDocumentNotInFolderType>
      }
      store: {
        check: () => Promise<{ success: boolean }>
        get: () => Promise<getStoreDataType>
        update: () => Promise<updatePathType>
      }
    }
  }
}
