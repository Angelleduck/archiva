import { IPC_CHANNELS } from '../../shared/ipc-channels'
import { ipcMain } from 'electron'
import type StoreService from '../services/store/store.service'
export function registerStoreIpc(storeService: StoreService, handle: typeof ipcMain.handle): void {
  handle(IPC_CHANNELS.store.get, () => {
    return storeService.getData()
  })

  handle(IPC_CHANNELS.store.update, async () => {
    return storeService.updatePath()
  })

  handle(IPC_CHANNELS.store.openFolder, () => {
    return storeService.openFolder()
  })
}
