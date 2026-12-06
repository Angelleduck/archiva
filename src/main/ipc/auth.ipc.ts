import { ipcMain } from 'electron'
import type { AuthService } from '../services/auth/auth.service'

export function registerAuthIpc(authService: AuthService): void {
  ipcMain.handle('auth:status', () => authService.status())
  ipcMain.handle('auth:register', (_event, username: string, password: string) =>
    authService.register(username, password)
  )
  ipcMain.handle('auth:login', (_event, username: string, password: string) =>
    authService.login(username, password)
  )
  ipcMain.handle('auth:logout', () => {
    authService.logout()
    return authService.status()
  })
}
