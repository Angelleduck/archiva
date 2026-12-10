import { useState } from 'react'
import type { LibraryDocument } from '../../../../../shared/documents'

interface DeleteModalProps {
  onCloseModal: () => void
  onDelete: (doc: LibraryDocument) => Promise<boolean>
  doc: LibraryDocument
}

export function DeleteModal({ onCloseModal, onDelete, doc }: DeleteModalProps): React.JSX.Element {
  const [deleting, setDeleting] = useState(false)
  const handleDelete = async (): Promise<void> => {
    if (deleting) return
    setDeleting(true)
    try {
      if (await onDelete(doc)) onCloseModal()
    } finally {
      setDeleting(false)
    }
  }
  return (
    <div className="inset-0 fixed bg-overlay/50 z-10 flex justify-center items-center">
      <div className="basis-md max-w-md bg-surface p-6 rounded-lg">
        <h3 className="font-bold text-xl mb-2">Supprimer le document</h3>
        <p>Supprimer ce document de la bibliothèque et de tous ses dossiers ?</p>
        <p className="font-semibold mb-2 truncate">{doc.filename}</p>
        <p className="text-sm text-subtle mb-4">
          Le fichier stocké dans la bibliothèque sera supprimé. Les fichiers en dehors de la
          bibliothèque ne seront pas modifiés.
        </p>

        <div className="flex gap-2">
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="bg-danger-button hover:bg-danger-button-hover transition-colors
             flex-1 rounded-lg py-2 cursor-pointer text-on-brand"
          >
            {deleting ? 'Suppression…' : 'Supprimer'}
          </button>
          <button
            type="button"
            onClick={onCloseModal}
            disabled={deleting}
            className="flex-1 border-2 border-outline
          hover:bg-hover transition-colors rounded-lg py-2 cursor-pointer"
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  )
}
