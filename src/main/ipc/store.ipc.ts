import { ipcMain } from 'electron'
import type StoreService from '../services/store/store.service'
export function registerStoreIpc(storeService: StoreService, handle: typeof ipcMain.handle): void {
  handle('store:get', () => {
    return storeService.getData()
  })

  handle('store:update', async () => {
    return storeService.updatePath()
  })
}
