import { IPC_CHANNELS } from '../shared/ipc-channels'
import { contextBridge, ipcRenderer } from 'electron'
import type { LibraryDocument, SelectedDocumentFile } from '../shared/documents'
import type { LibraryFolder } from '../shared/folders'
import type { AppApi } from '../shared/api'

// Custom APIs for renderer
const api = {
  auth: {
    status: () => ipcRenderer.invoke(IPC_CHANNELS.auth.status),
    register: (username: string, password: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.auth.register, username, password),
    login: (username: string, password: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.auth.login, username, password),
    logout: () => ipcRenderer.invoke(IPC_CHANNELS.auth.logout)
  },
  document: {
    selectFile: () => ipcRenderer.invoke(IPC_CHANNELS.document.selectFile),
    releaseSelection: (tokens: string[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.document.releaseSelection, tokens),
    importFile: (documents: SelectedDocumentFile[]) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.document.importFile,
        documents.map(({ previewToken }) => ({ previewToken }))
      ),
    getAll: (page: number, text: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.document.getAll, page, text),
    getRecent: () => ipcRenderer.invoke(IPC_CHANNELS.document.getRecent),
    open: (id: number) => ipcRenderer.invoke(IPC_CHANNELS.document.open, id),
    view: (id: number) => ipcRenderer.invoke(IPC_CHANNELS.document.view, id),
    preview: (token: string) => ipcRenderer.invoke(IPC_CHANNELS.document.preview, token),
    readRange: (handle: string, begin: number, end: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.document.readRange, handle, begin, end),
    closeView: (handle: string) => ipcRenderer.invoke(IPC_CHANNELS.document.closeView, handle),
    delete: (data: LibraryDocument[] | LibraryDocument) =>
      ipcRenderer.invoke(IPC_CHANNELS.document.delete, data),
    stats: () => ipcRenderer.invoke(IPC_CHANNELS.document.stats),
    renameDocument: (id: number, title: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.document.renameDocument, id, title),
    getDocumentCount: (text: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.document.getDocumentCount, text)
  },
  folder: {
    getRootFolders: (page: number, text: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.getRootFolders, page, text),
    get: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.folder.get, id),
    getSubfolders: (id: string, page: number, text: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.getSubfolders, id, page, text),
    getDocuments: (id: string, page: number, text: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.getDocuments, id, page, text),
    renameFolder: (folder: LibraryFolder, title: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.renameFolder, folder, title),
    create: (name: string) => ipcRenderer.invoke(IPC_CHANNELS.folder.create, name),
    createSubfolder: (parentId: number, name: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.createSubfolder, parentId, name),
    delete: (folder: LibraryFolder) => ipcRenderer.invoke(IPC_CHANNELS.folder.delete, folder),
    addDocument: (folderId: number, documentId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.addDocument, folderId, documentId),
    removeDocument: (folderId: number, documentId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.removeDocument, folderId, documentId),
    getFolderCount: (text: string) => ipcRenderer.invoke(IPC_CHANNELS.folder.getFolderCount, text),
    getSubfolderCount: (parentFolderId: number, text: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.getSubfolderCount, parentFolderId, text),
    getDocumentsNotInFolder: (folderId: number, page: number, text: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.getDocumentsNotInFolder, folderId, page, text),

    countDocumentsNotInFolder: (id: number, text: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.folder.countDocumentsNotInFolder, id, text)
  },
  store: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.store.get),
    update: () => ipcRenderer.invoke(IPC_CHANNELS.store.update),
    openFolder: () => ipcRenderer.invoke(IPC_CHANNELS.store.openFolder)
  }
} satisfies AppApi

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  Object.assign(window, { api })
}
