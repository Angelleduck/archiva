import { createContext, useContext } from 'react'
import type { AuthResult, AuthStatus } from 'src/main/services/auth/auth.type'

export interface AuthContextValue {
  status: AuthStatus
  register: (username: string, password: string) => Promise<AuthResult>
  login: (username: string, password: string) => Promise<AuthResult>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('AuthProvider is missing')
  return context
}
