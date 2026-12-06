export type AuthStatus = {
  registered: boolean
  authenticated: boolean
  username?: string
}

export type AuthResult = { success: true; status: AuthStatus } | { success: false; message: string }
