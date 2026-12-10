import { useState } from 'react'
import toast from 'react-hot-toast'
import type { LibraryDocument } from '../../../../../shared/documents'
import { validateRenameFilename } from '../../../../../shared/validation/rename-filename'

interface RenameModalProps {
  document: LibraryDocument
  onClose: () => void
  onRename: (id: number, filename: string) => Promise<boolean>
}

export function RenameModal({ document, onClose, onRename }: RenameModalProps): React.JSX.Element {
  const [name, setName] = useState(document.filename.replace(/\.pdf$/i, ''))
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (saving) return
    const { filename, error } = validateRenameFilename(name)
    if (error) {
      toast.error(error)
      return
    }
    setSaving(true)
    try {
      if (await onRename(document.id, filename)) onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="inset-0 fixed bg-black/50 z-10 flex justify-center items-center">
      <form onSubmit={handleSubmit} className="basis-md max-w-md bg-white p-6 rounded-lg">
        <h3 className="font-bold text-xl mb-2">Renommer le document</h3>
        <label htmlFor="document-name" className="block text-sm mb-2">
          Nom du fichier
        </label>
        <div className="flex items-center border-2 border-border-primary rounded-md mb-4 px-3">
          <input
            id="document-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full py-2 outline-none"
            autoFocus
          />
          <span className="text-gray-secondary">.pdf</span>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-blue-400 hover:bg-blue-500 flex-1 rounded-lg py-2 text-white disabled:opacity-50"
          >
            {saving ? 'Renommage…' : 'Renommer'}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 border-2 border-border-primary hover:bg-gray-50 rounded-lg py-2"
          >
            Annuler
          </button>
        </div>
      </form>
    </div>
  )
}
