import type { AppApi } from './api'

export const IPC_CHANNELS = {
  auth: {
    status: 'auth:status',
    register: 'auth:register',
    login: 'auth:login',
    logout: 'auth:logout'
  },
  document: {
    selectFile: 'document:select-files',
    releaseSelection: 'document:release-selection',
    importFile: 'document:import',
    getAll: 'document:get-all',
    getRecent: 'document:get-recentFiles',
    open: 'document:open',
    view: 'document:view',
    preview: 'document:preview',
    readRange: 'document:read-range',
    closeView: 'document:close-view',
    delete: 'document:delete-file',
    stats: 'document:get-stats',
    renameDocument: 'document:edit-title',
    getDocumentCount: 'document:count-all'
  },
  folder: {
    getRootFolders: 'folder:get-rootFolders',
    get: 'folder:get',
    getSubfolders: 'folder:getSubfolders',
    getDocuments: 'folder:get-document',
    renameFolder: 'folder:edit-title',
    create: 'folder:create',
    createSubfolder: 'folder:create-subfolder',
    delete: 'folder:delete',
    addDocument: 'folder:add-document',
    removeDocument: 'folder:remove-document',
    getFolderCount: 'folder:count-all',
    getSubfolderCount: 'folder:subfolder-CountAll',
    getDocumentsNotInFolder: 'folder:get-documentNotInFolder',
    countDocumentsNotInFolder: 'folder:countDocumentNotInFolder'
  },
  store: {
    get: 'store:get',
    update: 'store:update',
    openFolder: 'store:open-folder'
  }
} as const satisfies {
  [Namespace in keyof AppApi]: { [Method in keyof AppApi[Namespace]]: string }
}
