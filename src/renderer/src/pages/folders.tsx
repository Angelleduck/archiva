import { usePaginatedData } from '@renderer/hooks/use-paginated-data'
import { ROOT_FOLDER_PAGE_SIZE } from '../../../shared/pagination'
import { CreateFolderModal } from '@renderer/components/folder/modal/create-folder'
import { DeleteModal } from '@renderer/components/folder/modal/delete'
import { EditTitleModal } from '@renderer/components/folder/modal/edit-title'
import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { LibraryFolder } from '../../../shared/folders'
import { FolderCard } from '@renderer/components/folder/folder-card'
import { Glass } from '@renderer/components/svg/glass'
import { Paginate } from '@renderer/components/paginate'
import { useDebounce } from 'use-debounce'
import toast from 'react-hot-toast'

export default function Folders(): React.JSX.Element | null {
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

  if (isLoading) return null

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

      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="space-y-1">
            <h2 className="font-bold text-2xl">Mes Dossiers</h2>
            <p className="text-gray-secondary">Organiser vos documents par dossier</p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="flex gap-2 bg-blue-400 py-2 rounded-lg hover:bg-blue-500
          text-white px-4 items-center cursor-pointer"
          >
            <Plus />
            Nouveau dossier
          </button>
        </div>

        <div className="mb-4">
          <form
            onSubmit={handleSubmit}
            className="px-3 border-2 border-border-primary rounded-lg bg-white relative flex
            items-center gap-3 focus-within:border-blue-300 mb-2"
          >
            <Glass className="w-5 h-5 text-gray-400" />
            <input
              onChange={(e) => {
                setText(e.target.value)
                setPage(1)
              }}
              type="text"
              placeholder="Rechercher par nom"
              className="w-full py-3"
            />
          </form>
        </div>

        <div className="grid grid-cols-4 gap-x-6 gap-y-8 mb-4">
          {folders.map((folder) => (
            <FolderCard folder={folder} onSelectFolder={handleSelectFolder} key={folder.id} />
          ))}
        </div>
        <Paginate onPageUpdate={handlePageUpdate} page={page} totalPages={totalPages} />
      </div>
    </>
  )
}
