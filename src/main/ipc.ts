import type DocumentService from './services/document/document.service'
import type FolderService from './services/folder/folder.service'
import type StoreService from './services/store/store.service'
import type { AuthService } from './services/auth/auth.service'
import { ipcMain } from 'electron'
import { registerAuthIpc } from './ipc/auth.ipc'
import { registerDocumentIpc } from './ipc/document.ipc'
import { registerFolderIpc } from './ipc/folder.ipc'
import { registerStoreIpc } from './ipc/store.ipc'

export function registerIpc({
  documentService,
  folderService,
  storeService,
  authService
}: {
  documentService: DocumentService
  folderService: FolderService
  storeService: StoreService
  authService: AuthService
}): void {
  registerAuthIpc(authService)
  const protectedHandle: typeof ipcMain.handle = (channel, listener) => {
    ipcMain.handle(channel, (event, ...args) => {
      if (!authService.isAuthenticated()) throw new Error('AUTH_REQUIRED')
      return listener(event, ...args)
    })
  }
  registerDocumentIpc(documentService, protectedHandle)
  registerFolderIpc(folderService, protectedHandle)
  registerStoreIpc(storeService, protectedHandle)
}
