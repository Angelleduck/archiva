import { usePaginatedData } from '@renderer/hooks/use-paginated-data'
import { ROOT_FOLDER_PAGE_SIZE } from '../../../shared/pagination'
import { CreateFolderModal } from '@renderer/components/folder/modal/create-folder'
import { DeleteModal } from '@renderer/components/folder/modal/delete'
import { EditTitleModal } from '@renderer/components/folder/modal/edit-title'
import { Plus, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { LibraryFolder } from '../../../shared/folders'
import { FolderCard } from '@renderer/components/folder/folder-card'
import { Paginate } from '@renderer/components/paginate'
import { useDebounce } from 'use-debounce'
import toast from 'react-hot-toast'

export default function Folders(): React.JSX.Element {
  const [showModal, setShowModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showEditTitleModal, setShowEditTitleModal] = useState(false)
  const [folder, setFolder] = useState<LibraryFolder | null>(null)

  const [text, setText] = useState('')
  const [value] = useDebounce(text, 400)

  const loadPage = useCallback(
    async (page: number) => {
      const [folders, count] = await Promise.all([
        window.api.folder.getRootFolders(page, value),
        window.api.folder.getFolderCount(value)
      ])
      if (!folders.success || !count.success) throw new Error('Chargement impossible')
      return { items: folders.data, total: count.data }
    },
    [value]
  )
  const {
    items: folders,
    setItems: setFolders,
    isLoading,
    page,
    setPage,
    totalPages,
    refresh
  } = usePaginatedData({
    loadPage,
    pageSize: ROOT_FOLDER_PAGE_SIZE,
    errorMessage: 'Impossible de charger les dossiers.'
  })

  const handleCloseModal = (): void => {
    setShowModal(false)
  }

  const handleRefresh = (): void => {
    refresh()
  }

  const handleEdit = async (folder: LibraryFolder | null, title: string): Promise<boolean> => {
    if (!folder) return false
    try {
      const result = await window.api.folder.renameFolder(folder, title)
      if (!result.success) throw new Error('Modification refusée')
      setFolders((prev) =>
        prev.map((currFolder) =>
          currFolder.id === folder.id ? { ...currFolder, name: title } : currFolder
        )
      )
      return true
    } catch {
      toast.error('Impossible de renommer le dossier.')
      return false
    }
  }

  const handleDeleteFolder = async (folder: LibraryFolder | null): Promise<void> => {
    if (!folder) return
    try {
      const result = await window.api.folder.delete(folder)
      if (!result.success) throw new Error('Suppression refusée')
      if (folders.length === 1 && page > 1) setPage((page) => page - 1)
      else refresh()
      handleCloseDeleteModal()
    } catch {
      toast.error('Impossible de supprimer le dossier.')
    }
  }
  const handleCloseDeleteModal = (): void => {
    setShowDeleteModal(false)
  }

  const handleCloseEditTitleModal = (): void => {
    setShowEditTitleModal(false)
  }

  const handleSelectFolder = (folder: LibraryFolder, purpose: 'delete' | 'edit'): void => {
    setFolder(folder)
    if (purpose === 'delete') {
      setShowDeleteModal(true)
    } else {
      setShowEditTitleModal(true)
    }
  }

  const handlePageUpdate = (selectedPage: number): void => {
    setPage(selectedPage)
  }

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>): void => {
    e.preventDefault()
    setPage(1)
    handleRefresh()
  }

  return (
    <>
      {showEditTitleModal && (
        <EditTitleModal
          onCloseModal={handleCloseEditTitleModal}
          onEdit={handleEdit}
          folder={folder}
        />
      )}
      {showDeleteModal && (
        <DeleteModal
          onCloseModal={handleCloseDeleteModal}
          onDelete={handleDeleteFolder}
          folder={folder}
        />
      )}
      {showModal && <CreateFolderModal onCloseModal={handleCloseModal} onRefresh={handleRefresh} />}

      <div className="space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-medium text-black-primary">Mes dossiers</h1>
            <p className="text-sm text-gray-secondary">
              Organisez vos documents dans des dossiers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex cursor-pointer items-center justify-center gap-2 self-start rounded-lg
              bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-colors
              hover:bg-blue-600 focus-visible:ring-2 focus-visible:ring-blue-400
              focus-visible:ring-offset-2 focus-visible:outline-none sm:self-auto"
          >
            <Plus size={18} aria-hidden="true" />
            Nouveau dossier
          </button>
        </header>

        <form
          onSubmit={handleSubmit}
          role="search"
          className="flex w-full items-center gap-3 rounded-lg border border-border-primary bg-white
            px-3.5 focus-within:ring-2 focus-within:ring-blue-400"
        >
          <Search size={18} className="shrink-0 text-gray-secondary" aria-hidden="true" />
          <label htmlFor="folder-search" className="sr-only">
            Rechercher un dossier
          </label>
          <input
            id="folder-search"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setPage(1)
            }}
            type="search"
            placeholder="Rechercher un dossier"
            className="min-w-0 w-full py-2.5 text-sm text-black-primary placeholder:text-gray-secondary
              focus-visible:outline-none"
          />
        </form>

        {isLoading ? (
          <p className="rounded-xl border border-border-primary bg-white px-5 py-10 text-center text-sm text-gray-secondary">
            Chargement des dossiers…
          </p>
        ) : folders.length === 0 ? (
          <div className="rounded-xl border border-border-primary bg-white px-5 py-10 text-center">
            <p className="text-sm text-gray-secondary">
              {value
                ? 'Aucun dossier ne correspond à votre recherche.'
                : 'Aucun dossier pour le moment.'}
            </p>
            {!value && (
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="mt-3 cursor-pointer rounded-md text-sm font-medium text-blue-600
                  hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-400
                  focus-visible:outline-none"
              >
                Créer un dossier
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {folders.map((folder) => (
                <FolderCard folder={folder} onSelectFolder={handleSelectFolder} key={folder.id} />
              ))}
            </div>
            <Paginate onPageUpdate={handlePageUpdate} page={page} totalPages={totalPages} />
          </>
        )}
      </div>
    </>
  )
}
