import { CirclePlus } from 'lucide-react'

import type { LibraryFolder } from '../../../../shared/folders'
import { DeleteModal } from './modal/delete'
import { useState } from 'react'
import { EditTitleModal } from './modal/edit-title'
import { FolderCard } from './folder-card'
import { Paginate } from '../paginate'
import toast from 'react-hot-toast'

interface SubfoldersProps {
  subfolders: LibraryFolder[]
  handleSetShowFolderModal: () => void
  setSubfolders: React.Dispatch<React.SetStateAction<LibraryFolder[]>>
  page: number
  totalPages: number
  setPage: React.Dispatch<React.SetStateAction<number>>
  handlePageUpdate: (arg: number) => void
  refresh: () => void
}

export function Subfolders({
  subfolders,
  handleSetShowFolderModal,
  setSubfolders,
  page,
  totalPages,
  handlePageUpdate,
  refresh,
  setPage
}: SubfoldersProps): React.JSX.Element {
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showEditTitleModal, setShowEditTitleModal] = useState(false)
  const [folder, setFolder] = useState<LibraryFolder | null>(null)

  const handleSelectFolder = (folder: LibraryFolder, purpose: 'delete' | 'edit'): void => {
    setFolder(folder)
    if (purpose === 'delete') {
      setShowDeleteModal(true)
    } else {
      setShowEditTitleModal(true)
    }
  }

  const handleEdit = async (folder: LibraryFolder | null, title: string): Promise<boolean> => {
    if (!folder) return false
    try {
      const result = await window.api.folder.renameFolder(folder, title)
      if (!result.success) throw new Error('Modification refusée')
      setSubfolders((prev) =>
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
      if (subfolders.length === 1 && page > 1) setPage((page) => page - 1)
      else refresh()
      handleCloseDeleteModal()
    } catch {
      toast.error('Impossible de supprimer le dossier.')
    }
  }
  const handleCloseEditTitleModal = (): void => {
    setShowEditTitleModal(false)
  }
  const handleCloseDeleteModal = (): void => {
    setShowDeleteModal(false)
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
      <section className="mb-6">
        <h2 className="mb-3 text-base font-medium text-black-primary">Sous-dossiers</h2>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            onClick={handleSetShowFolderModal}
            className="flex min-h-36 cursor-pointer items-center justify-center rounded-[10px]
              border border-dashed border-gray-300 bg-white p-5 text-center transition-colors
              hover:border-blue-400 hover:bg-blue-50/50 focus-visible:ring-2
              focus-visible:ring-blue-400 focus-visible:outline-none"
          >
            <span className="flex flex-col items-center gap-1">
              <CirclePlus size={56} className="text-blue-400" aria-hidden="true" />
              <span className="text-sm text-black-primary">Nouveau dossier</span>
            </span>
          </button>
          {subfolders.map((folder) => (
            <FolderCard folder={folder} onSelectFolder={handleSelectFolder} key={folder.id} />
          ))}
        </div>
        <Paginate onPageUpdate={handlePageUpdate} page={page} totalPages={totalPages} />
      </section>
    </>
  )
}
