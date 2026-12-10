import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, FileText, Folder, HardDrive } from 'lucide-react'
import toast from 'react-hot-toast'
import { formatFileSize } from '@renderer/lib/format'
import type { LibraryDocument, LibraryStats } from '../../../shared/documents'

export default function Home(): React.JSX.Element {
  const [stats, setStats] = useState<LibraryStats | null>(null)
  const [documents, setDocuments] = useState<LibraryDocument[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function loadDocuments(): Promise<void> {
      try {
        const result = await window.api.document.getRecent()
        if (!active) return
        if (!result.success) throw new Error('Documents récents indisponibles')
        setDocuments(result.data)
      } catch {
        if (active) toast.error('Impossible de charger les documents récents.')
      } finally {
        if (active) setIsLoading(false)
      }
    }
    void loadDocuments()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    async function loadStats(): Promise<void> {
      try {
        const result = await window.api.document.stats()
        if (!active) return
        if (!result.success) throw new Error('Statistiques indisponibles')
        setStats(result.data)
      } catch {
        if (active) toast.error('Impossible de charger les statistiques.')
      }
    }
    void loadStats()
    return () => {
      active = false
    }
  }, [])

  const openExternally = async (document: LibraryDocument): Promise<void> => {
    try {
      const result = await window.api.document.open(document.id)
      if (!result.success) toast.error(result.message || 'Impossible d’ouvrir ce document.')
    } catch {
      toast.error('Impossible d’ouvrir ce document.')
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-medium text-content">Accueil</h1>
        <p className="text-sm text-subtle">Votre bibliothèque en un coup d’œil.</p>
      </header>

      <section aria-label="Aperçu de la bibliothèque" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[10px] border border-outline bg-surface p-5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-highlight text-link">
            <FileText size={18} aria-hidden="true" />
          </span>
          <p className="mt-4 text-2xl font-medium text-content">{stats?.total_file ?? '—'}</p>
          <p className="mt-1 text-sm text-subtle">Documents</p>
        </div>
        <div className="rounded-[10px] border border-outline bg-surface p-5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-highlight text-link">
            <Folder size={18} aria-hidden="true" />
          </span>
          <p className="mt-4 text-2xl font-medium text-content">{stats?.total_folder ?? '—'}</p>
          <p className="mt-1 text-sm text-subtle">Dossiers</p>
        </div>
        <div className="rounded-[10px] border border-outline bg-surface p-5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-highlight text-link">
            <HardDrive size={18} aria-hidden="true" />
          </span>
          <p className="mt-4 text-2xl font-medium text-content">
            {stats ? formatFileSize(stats.total_size) : '—'}
          </p>
          <p className="mt-1 text-sm text-subtle">Espace utilisé</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-outline bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-medium text-content">Documents récents</h2>
            <p className="mt-1 text-sm text-subtle">Vos derniers PDF importés.</p>
          </div>
          <Link
            to="/documents"
            className="rounded-md text-sm font-medium text-link hover:text-link-hover
              focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Voir tous les documents
          </Link>
        </div>
        {isLoading ? (
          <p className="border-t border-outline px-5 py-8 text-center text-sm text-subtle">
            Chargement des documents…
          </p>
        ) : documents.length === 0 ? (
          <div className="border-t border-outline px-5 py-8 text-center">
            <p className="text-sm text-subtle">Aucun document importé pour le moment.</p>
            <Link
              to="/import"
              className="mt-3 inline-block rounded-md text-sm font-medium text-link
                hover:text-link-hover focus-visible:ring-2 focus-visible:ring-ring
                focus-visible:outline-none"
            >
              Importer des documents
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-outline border-t border-outline">
            {documents.map((document) => (
              <li key={document.id} className="flex min-w-0 items-center gap-3 px-5 py-3 sm:px-6">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-hover text-subtle">
                  <FileText size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/documents/${document.id}/view`}
                    title={document.filename}
                    className="block w-fit max-w-full truncate rounded-sm text-sm font-medium
                      text-content hover:text-link focus-visible:ring-2
                      focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {document.filename}
                  </Link>
                  <p className="mt-0.5 text-xs text-subtle">
                    {formatFileSize(document.size)} ·{' '}
                    {new Date(document.created_at).toLocaleDateString('fr-FR')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void openExternally(document)}
                  aria-label={`Ouvrir ${document.filename} avec une autre application`}
                  title="Ouvrir avec une autre application"
                  className="flex size-8 shrink-0 cursor-pointer items-center justify-center
                    rounded-md text-subtle hover:bg-hover hover:text-content
                    focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <ExternalLink size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
