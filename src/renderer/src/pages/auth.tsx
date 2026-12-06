import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@renderer/auth/auth-context'

function AuthPage({ mode }: { mode: 'register' | 'login' }): React.JSX.Element {
  const { status, register, login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (status.authenticated) return <Navigate to="/" replace />
  if (mode === 'register' && status.registered) return <Navigate to="/login" replace />
  if (mode === 'login' && !status.registered) return <Navigate to="/register" replace />

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (submitting) return
    setMessage('')
    if (mode === 'register' && password !== confirmation) {
      setMessage('Les mots de passe ne correspondent pas.')
      return
    }
    setSubmitting(true)
    try {
      const result =
        mode === 'register'
          ? await register(username.trim(), password)
          : await login(username.trim(), password)
      if (result.success) navigate('/', { replace: true })
      else setMessage(result.message)
    } catch {
      setMessage('Impossible de se connecter au compte local.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex w-full items-center justify-center bg-main-bg p-5">
      <div className="w-full max-w-md rounded-xl border border-border-primary bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-black-primary">Archiva</h1>
        <p className="mt-2 text-gray-secondary">
          {mode === 'register' ? 'Créer votre compte local' : 'Se connecter à votre bibliothèque'}
        </p>
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="username" className="mb-2 block text-sm font-medium">
              Nom d’utilisateur
            </label>
            <input
              id="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
              minLength={mode === 'register' ? 3 : undefined}
              maxLength={32}
              autoFocus
              className="w-full rounded-md border border-border-primary px-3 py-2 focus:border-blue-400"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-medium">
              Mot de passe
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={mode === 'register' ? 10 : undefined}
              maxLength={128}
              className="w-full rounded-md border border-border-primary px-3 py-2 focus:border-blue-400"
            />
          </div>
          {mode === 'register' && (
            <div>
              <label htmlFor="confirmation" className="mb-2 block text-sm font-medium">
                Confirmer le mot de passe
              </label>
              <input
                id="confirmation"
                type="password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="new-password"
                required
                className="w-full rounded-md border border-border-primary px-3 py-2 focus:border-blue-400"
              />
            </div>
          )}
          {message && (
            <p role="alert" className="text-sm text-red-600">
              {message}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-blue-400 py-2.5 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {submitting
              ? 'Veuillez patienter…'
              : mode === 'register'
                ? 'Créer le compte'
                : 'Se connecter'}
          </button>
        </form>
        <p className="mt-6 text-xs text-gray-secondary">
          Compte local uniquement. Les documents restent lisibles directement sur cet ordinateur.
        </p>
      </div>
    </main>
  )
}

export function Register(): React.JSX.Element {
  return <AuthPage mode="register" />
}

export function Login(): React.JSX.Element {
  return <AuthPage mode="login" />
}
