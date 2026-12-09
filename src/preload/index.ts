import { contextBridge, ipcRenderer } from 'electron'
import type { Document, SelectedFiles } from '../main/services/document/document.type'
import type { Folder } from '../main/services/folder/folder.type'
import type { AppApi } from './api.type'

// Custom APIs for renderer
const api = {
  auth: {
    status: () => ipcRenderer.invoke('auth:status'),
    register: (username: string, password: string) =>
      ipcRenderer.invoke('auth:register', username, password),
    login: (username: string, password: string) =>
      ipcRenderer.invoke('auth:login', username, password),
    logout: () => ipcRenderer.invoke('auth:logout')
  },
  //=========================== Documents ============================//
  document: {
    selectFile: () => ipcRenderer.invoke('document:select-files'),
    importFile: (documents: SelectedFiles[]) =>
      ipcRenderer.invoke(
        'document:import',
        documents.map(({ previewToken }) => ({ previewToken }))
      ),
    getAll: (page: number, text: string) => ipcRenderer.invoke('document:get-all', page, text),
    getRecent: () => ipcRenderer.invoke('document:get-recentFiles'),
    open: (id: number) => ipcRenderer.invoke('document:open', id),
    view: (id: number) => ipcRenderer.invoke('document:view', id),
    preview: (token: string) => ipcRenderer.invoke('document:preview', token),
    readRange: (handle: string, begin: number, end: number) =>
      ipcRenderer.invoke('document:read-range', handle, begin, end),
    closeView: (handle: string) => ipcRenderer.invoke('document:close-view', handle),
    delete: (data: Document[] | Document) => ipcRenderer.invoke('document:delete-file', data),
    stats: () => ipcRenderer.invoke('document:get-stats'),
    editDocumentTitle: (id: number, title: string) =>
      ipcRenderer.invoke('document:edit-title', id, title),
    getDocumentCount: (text: string) => ipcRenderer.invoke('document:count-all', text)
  },

  //=========================== Folders ============================//
  folder: {
    getRootFolders: (page: number, text: string) =>
      ipcRenderer.invoke('folder:get-rootFolders', page, text),
    get: (id: string) => ipcRenderer.invoke('folder:get', id),
    getSubfolders: (id: string, page: number, text: string) =>
      ipcRenderer.invoke('folder:getSubfolders', id, page, text),
    getDocuments: (id: string, page: number, text: string) =>
      ipcRenderer.invoke('folder:get-document', id, page, text),
    editFolderTitle: (folder: Folder, title: string) =>
      ipcRenderer.invoke('folder:edit-title', folder, title),
    create: (name: string) => ipcRenderer.invoke('folder:create', name),
    createSubfolder: (parentId: number, name: string) =>
      ipcRenderer.invoke('folder:create-subfolder', parentId, name),
    delete: (id: Folder) => ipcRenderer.invoke('folder:delete', id),
    addDocument: (folderId: number, documentId: number) =>
      ipcRenderer.invoke('folder:add-document', folderId, documentId),
    removeDocument: (folderId: number, documentId: number) =>
      ipcRenderer.invoke('folder:remove-document', folderId, documentId),
    getFolderCount: (text: string) => ipcRenderer.invoke('folder:count-all', text),
    getSubfolderCount: (parentFolderId: number, text: string) =>
      ipcRenderer.invoke('folder:subfolder-CountAll', parentFolderId, text),
    getDocumentsNotInFolder: (id: number, arg: number, text: string) =>
      ipcRenderer.invoke('folder:get-documentNotInFolder', id, arg, text),

    countDocumentNotInFolder: (id: number, text: string) =>
      ipcRenderer.invoke('folder:countDocumentNotInFolder', id, text)
  },
  //====================================Store=================================//
  store: {
    get: () => ipcRenderer.invoke('store:get'),
    update: () => ipcRenderer.invoke('store:update')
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
