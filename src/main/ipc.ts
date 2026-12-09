import type DocumentService from './services/document/document.service'
import type FolderService from './services/folder/folder.service'
import type StoreService from './services/store/store.service'
import type { AuthService } from './services/auth/auth.service'
import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { registerAuthIpc } from './ipc/auth.ipc'
import { registerDocumentIpc } from './ipc/document.ipc'
import { registerFolderIpc } from './ipc/folder.ipc'
import { registerStoreIpc } from './ipc/store.ipc'

export function registerIpc({
  documentService,
  folderService,
  storeService,
  authService,
  isTrustedSender
}: {
  documentService: DocumentService
  folderService: FolderService
  storeService: StoreService
  authService: AuthService
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
}): () => void {
  const localHandle: typeof ipcMain.handle = (channel, listener) => {
    ipcMain.handle(channel, (event, ...args) => {
      if (!isTrustedSender(event)) throw new Error('UNTRUSTED_SENDER')
      return listener(event, ...args)
    })
  }
  const protectedHandle: typeof ipcMain.handle = (channel, listener) => {
    localHandle(channel, (event, ...args) => {
      if (!authService.isAuthenticated()) throw new Error('AUTH_REQUIRED')
      return listener(event, ...args)
    })
  }
  const closeViews = registerDocumentIpc(documentService, protectedHandle, localHandle)
  registerAuthIpc(authService, localHandle, closeViews)
  registerFolderIpc(folderService, protectedHandle)
  registerStoreIpc(storeService, protectedHandle)
  return closeViews
}
