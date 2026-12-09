import type { ipcMain } from 'electron'
import type { AuthService } from '../services/auth/auth.service'

export function registerAuthIpc(
  authService: AuthService,
  handle: typeof ipcMain.handle,
  closeViews: () => void
): void {
  handle('auth:status', () => authService.status())
  handle('auth:register', (_event, username: string, password: string) =>
    authService.register(username, password)
  )
  handle('auth:login', (_event, username: string, password: string) =>
    authService.login(username, password)
  )
  handle('auth:logout', () => {
    authService.logout()
    closeViews()
    return authService.status()
  })
}
