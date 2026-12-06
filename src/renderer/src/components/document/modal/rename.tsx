import { useState } from 'react'
import type { Document } from 'src/main/services/document/document.type'

interface RenameModalProps {
  document: Document
  onClose: () => void
  onRename: (id: number, filename: string) => Promise<boolean>
}

export function RenameModal({ document, onClose, onRename }: RenameModalProps): React.JSX.Element {
  const [name, setName] = useState(document.filename.replace(/\.pdf$/i, ''))
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    const trimmed = name.trim().replace(/\.pdf$/i, '')
    if (!trimmed || saving) return
    setSaving(true)
    try {
      if (await onRename(document.id, `${trimmed}.pdf`)) onClose()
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
            required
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
