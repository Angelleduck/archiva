import { useEffect, useState } from 'react'
import type { AuthResult, AuthStatus } from '../../../shared/auth'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [status, setStatus] = useState<AuthStatus | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    window.api.auth.status().then(
      (result) => {
        if (active) setStatus(result)
      },
      () => {
        if (active) setLoadError(true)
      }
    )
    return () => {
      active = false
    }
  }, [retry])

  const register = async (username: string, password: string): Promise<AuthResult> => {
    const result = await window.api.auth.register(username, password)
    if (result.success) setStatus(result.status)
    return result
  }

  const login = async (username: string, password: string): Promise<AuthResult> => {
    const result = await window.api.auth.login(username, password)
    if (result.success) setStatus(result.status)
    return result
  }

  const logout = async (): Promise<void> => {
    const result = await window.api.auth.logout()
    setStatus(result)
  }

  if (!status) {
    return (
      <div className="w-full flex items-center justify-center bg-page">
        {loadError ? (
          <div className="text-center space-y-4">
            <p>Impossible de charger le compte local.</p>
            <button
              type="button"
              className="rounded-md bg-brand px-4 py-2 text-on-brand hover:bg-brand-hover"
              onClick={() => {
                setLoadError(false)
                setRetry((value) => value + 1)
              }}
            >
              Réessayer
            </button>
          </div>
        ) : (
          <p>Chargement…</p>
        )}
      </div>
    )
  }

  return (
    <AuthContext.Provider value={{ status, register, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
