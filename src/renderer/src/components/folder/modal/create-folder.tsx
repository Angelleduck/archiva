import { useState, type FormEvent } from 'react'
import toast from 'react-hot-toast'
import { validateFolderName } from '../../../../../shared/validation/folder-name'

interface CreateFolderModalProps {
  onCloseModal: () => void
  onRefresh: () => void
  parentId?: string
}

export function CreateFolderModal({
  onCloseModal,
  onRefresh,
  parentId
}: CreateFolderModalProps): React.JSX.Element {
  const [saving, setSaving] = useState(false)
  const errorMessage =
    parentId === undefined
      ? 'Impossible de créer le dossier.'
      : 'Impossible de créer le sous-dossier.'
  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    if (saving) return

    const formData = new FormData(e.currentTarget)
    const { name, error } = validateFolderName(formData.get('name') as string)
    if (error) {
      toast.error(error)
      return
    }
    setSaving(true)
    try {
      const result =
        parentId === undefined
          ? await window.api.folder.create(name)
          : await window.api.folder.createSubfolder(Number(parentId), name)
      if (!result.success) {
        toast.error(errorMessage)
        return
      }
      onRefresh()
      onCloseModal()
    } catch {
      toast.error(errorMessage)
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="inset-0 fixed bg-overlay/50 z-10 flex justify-center items-center">
      <form onSubmit={handleSubmit} className="basis-md bg-surface p-6 rounded-lg">
        <h3 className="font-bold text-xl mb-2">Nouveau dossier</h3>

        <div className="mb-4 space-y-2">
          <label className="block text-sm text-content">Nom du dossier</label>
          <input
            id="name"
            name="name"
            autoFocus
            className="border-2 outline-none transition-all duration-300 border-outline
             focus:border-ring w-full px-3 p-2.5 rounded-md"
            placeholder="Project 2025"
            type="text"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-brand hover:bg-brand-hover transition-colors
             flex-1 rounded-lg py-2 cursor-pointer text-on-brand"
          >
            Creer
          </button>
          <button
            type="button"
            onClick={onCloseModal}
            className="flex-1 border-2 border-outline
          hover:bg-hover transition-colors rounded-lg py-2 cursor-pointer"
          >
            Annuler
          </button>
        </div>
      </form>
    </div>
  )
}
