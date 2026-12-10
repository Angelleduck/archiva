import type { LibraryFolder } from '../../../../../shared/folders'

interface DeleteModalProps {
  onCloseModal: () => void
  onDelete: (folder: LibraryFolder | null) => Promise<void>
  folder: LibraryFolder | null
}

export function DeleteModal({
  onCloseModal,
  onDelete,
  folder
}: DeleteModalProps): React.JSX.Element {
  return (
    <div className="inset-0 fixed bg-overlay/50 z-10 flex justify-center items-center">
      <div className="basis-md max-w-md bg-surface p-6 rounded-lg">
        <h3 className="font-bold text-xl mb-2">Supprimer dossier</h3>
        <p>Êtes-vous sûr de vouloir supprimer</p>
        <p className="font-semibold mb-2 truncate">{folder?.name} ?</p>

        <div className="flex gap-2">
          <button
            onClick={() => {
              onDelete(folder)
            }}
            className="bg-danger-button hover:bg-danger-button-hover transition-colors
             flex-1 rounded-lg py-2 cursor-pointer text-on-brand"
          >
            Supprimer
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
      </div>
    </div>
  )
}
