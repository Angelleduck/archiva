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
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-medium text-black-primary">Accueil</h1>
        <p className="text-sm text-gray-secondary">Votre bibliothèque en un coup d’œil.</p>
      </header>

      <section aria-label="Aperçu de la bibliothèque" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[10px] border border-border-primary bg-white p-5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-blue-50 text-blue-500">
            <FileText size={18} aria-hidden="true" />
          </span>
          <p className="mt-4 text-2xl font-medium text-black-primary">{stats?.total_file ?? '—'}</p>
          <p className="mt-1 text-sm text-gray-secondary">Documents</p>
        </div>
        <div className="rounded-[10px] border border-border-primary bg-white p-5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-blue-50 text-blue-500">
            <Folder size={18} aria-hidden="true" />
          </span>
          <p className="mt-4 text-2xl font-medium text-black-primary">
            {stats?.total_folder ?? '—'}
          </p>
          <p className="mt-1 text-sm text-gray-secondary">Dossiers</p>
        </div>
        <div className="rounded-[10px] border border-border-primary bg-white p-5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-blue-50 text-blue-500">
            <HardDrive size={18} aria-hidden="true" />
          </span>
          <p className="mt-4 text-2xl font-medium text-black-primary">
            {stats ? formatFileSize(stats.total_size) : '—'}
          </p>
          <p className="mt-1 text-sm text-gray-secondary">Espace utilisé</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border-primary bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-medium text-black-primary">Documents récents</h2>
            <p className="mt-1 text-sm text-gray-secondary">Vos derniers PDF importés.</p>
          </div>
          <Link
            to="/documents"
            className="rounded-md text-sm font-medium text-blue-600 hover:text-blue-700
              focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
          >
            Voir tous les documents
          </Link>
        </div>
        {isLoading ? (
          <p className="border-t border-border-primary px-5 py-8 text-center text-sm text-gray-secondary">
            Chargement des documents…
          </p>
        ) : documents.length === 0 ? (
          <div className="border-t border-border-primary px-5 py-8 text-center">
            <p className="text-sm text-gray-secondary">Aucun document importé pour le moment.</p>
            <Link
              to="/import"
              className="mt-3 inline-block rounded-md text-sm font-medium text-blue-600
                hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-400
                focus-visible:outline-none"
            >
              Importer des documents
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-border-primary border-t border-border-primary">
            {documents.map((document) => (
              <li key={document.id} className="flex min-w-0 items-center gap-3 px-5 py-3 sm:px-6">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-secondary">
                  <FileText size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/documents/${document.id}/view`}
                    title={document.filename}
                    className="block w-fit max-w-full truncate rounded-sm text-sm font-medium
                      text-black-primary hover:text-blue-600 focus-visible:ring-2
                      focus-visible:ring-blue-400 focus-visible:outline-none"
                  >
                    {document.filename}
                  </Link>
                  <p className="mt-0.5 text-xs text-gray-secondary">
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
                    rounded-md text-gray-secondary hover:bg-gray-100 hover:text-black-primary
                    focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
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
