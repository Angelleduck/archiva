import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useTheme } from '@renderer/hooks/use-theme'
import type { ThemePreference } from '@renderer/lib/theme'

export default function Settings(): React.JSX.Element {
  const { theme, setTheme } = useTheme()
  const [path, setPath] = useState('')
  const [moving, setMoving] = useState(false)
  const [opening, setOpening] = useState(false)

  useEffect(() => {
    let active = true
    async function fetchData(): Promise<void> {
      try {
        const res = await window.api.store.get()
        if (!active) return
        if (res.success) {
          setPath(res.data)
          if (res.warning) toast.error(res.warning, { duration: 8000 })
        } else {
          toast.error("Impossible de charger l'emplacement des documents.")
        }
      } catch {
        if (active) toast.error("Impossible de charger l'emplacement des documents.")
      }
    }
    void fetchData()
    return () => {
      active = false
    }
  }, [])

  const handleUpdateLocation = async (): Promise<void> => {
    setMoving(true)
    try {
      const result = await window.api.store.update()
      if (!result) return
      if (!result.success) {
        toast.error(result.message, { duration: 8000 })
        return
      }
      setPath(result.path)
      if (result.warning) toast.error(result.warning, { duration: 8000 })
      else toast.success('Les documents ont été déplacés.')
    } catch {
      toast.error('Impossible de déplacer les documents.')
    } finally {
      setMoving(false)
    }
  }

  const handleOpenFolder = async (): Promise<void> => {
    setOpening(true)
    try {
      const result = await window.api.store.openFolder()
      if (!result.success) {
        toast.error(result.message || 'Impossible d’ouvrir le dossier des documents.')
      }
    } catch {
      toast.error('Impossible d’ouvrir le dossier des documents.')
    } finally {
      setOpening(false)
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-medium text-content">Paramètres</h1>
        <p className="text-sm text-subtle">Personnalisez votre espace et votre bibliothèque.</p>
      </header>
      <section className="rounded-[10px] border border-outline bg-surface p-5 sm:p-6">
        <h2 className="font-medium text-content">Apparence</h2>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label htmlFor="theme" className="text-sm font-medium text-content">
              Thème de l’application
            </label>
            <p id="theme-description" className="mt-1 text-sm text-subtle">
              Le mode système suit l’apparence de votre ordinateur.
            </p>
          </div>
          <select
            id="theme"
            value={theme}
            aria-describedby="theme-description"
            onChange={(event) => {
              if (!setTheme(event.target.value as ThemePreference)) {
                toast.error('Le thème a été appliqué, mais n’a pas pu être enregistré.')
              }
            }}
            className="rounded-lg border border-outline-strong bg-surface px-3 py-2 text-sm
              text-content focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <option value="light">Clair</option>
            <option value="dark">Sombre</option>
            <option value="system">Système</option>
          </select>
        </div>
      </section>
      <section className="rounded-[10px] border border-outline bg-surface p-5 sm:p-6">
        <h2 className="font-medium text-content">Emplacement des documents</h2>
        <div className="mt-4 flex flex-col gap-4 rounded-lg bg-hover p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-subtle break-all">Emplacement actuel : {path}</p>
            {moving && (
              <p className="mt-1 text-sm text-subtle" role="status">
                Déplacement en cours…
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 sm:shrink-0">
            <button
              type="button"
              onClick={handleOpenFolder}
              disabled={!path || moving || opening}
              className="cursor-pointer rounded-lg border border-outline-strong bg-surface px-4 py-2
                text-sm font-medium text-content transition-colors hover:bg-hover
                disabled:cursor-not-allowed disabled:opacity-50"
            >
              Ouvrir le dossier
            </button>
            <button
              type="button"
              onClick={handleUpdateLocation}
              disabled={moving}
              className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-medium
                text-on-brand transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {moving ? 'Déplacement…' : 'Changer'}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
