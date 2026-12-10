import { IPC_CHANNELS } from '../../shared/ipc-channels'
import type { ipcMain } from 'electron'
import type { AuthService } from '../services/auth/auth.service'

export function registerAuthIpc(
  authService: AuthService,
  handle: typeof ipcMain.handle,
  closeViews: () => void
): void {
  handle(IPC_CHANNELS.auth.status, () => authService.status())
  handle(IPC_CHANNELS.auth.register, (_event, username: string, password: string) =>
    authService.register(username, password)
  )
  handle(IPC_CHANNELS.auth.login, (_event, username: string, password: string) =>
    authService.login(username, password)
  )
  handle(IPC_CHANNELS.auth.logout, () => {
    authService.logout()
    closeViews()
    return authService.status()
  })
}
