import { useState } from 'react'
import toast from 'react-hot-toast'
import type { LibraryFolder } from '../../../../../shared/folders'
import { validateFolderName } from '../../../../../shared/validation/folder-name'

interface EditTitleModalProps {
  onCloseModal: () => void
  onEdit: (folder: LibraryFolder | null, title: string) => Promise<boolean>
  folder: LibraryFolder | null
}

export function EditTitleModal({
  onCloseModal,
  onEdit,
  folder
}: EditTitleModalProps): React.JSX.Element {
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    if (saving) return
    const { name, error } = validateFolderName(title)
    if (error) {
      toast.error(error)
      return
    }
    setSaving(true)
    try {
      if (await onEdit(folder, name)) onCloseModal()
    } catch {
      toast.error('Impossible de renommer le dossier.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="inset-0 fixed bg-black/50 z-10 flex justify-center items-center">
      <form onSubmit={handleSubmit} className="basis-md max-w-md bg-white p-6 rounded-lg">
        <h3 className="font-bold text-xl mb-2">Modifier</h3>
        <p>Modifier nom du dossier</p>
        <p className="font-bold truncate">{folder?.name}</p>
        <div className="px-3 border-2 border-border-primary rounded-lg bg-white relative flex items-center gap-3 focus-within:border-blue-300 mb-2">
          <input
            onChange={(e) => setTitle(e.target.value)}
            type="text"
            placeholder="Nouveau nom"
            className="w-full py-2"
            autoFocus
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-blue-400 hover:bg-blue-500 transition-colors
             flex-1 rounded-lg py-2 cursor-pointer text-white"
          >
            Modifier
          </button>
          <button
            type="button"
            onClick={onCloseModal}
            className="flex-1 border-2 border-border-primary 
          hover:bg-gray-50 transition-colors rounded-lg py-2 cursor-pointer"
          >
            Annuler
          </button>
        </div>
      </form>
    </div>
  )
}
