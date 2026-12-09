import { Paginate } from '@renderer/components/paginate'
import { Glass } from '@renderer/components/svg/glass'
import { useAvailableDocuments } from '@renderer/hooks/useAvailableDocuments'
import { FolderIcon, Plus, X } from 'lucide-react'
import { useState } from 'react'
import type { Document as DocumentType } from 'src/main/services/document/document.type'
import toast from 'react-hot-toast'

interface DocumentModalProps {
  onCloseModal: () => void
  onTrigger: () => void
  folderId: number
}

export function DocumentModal({
  onCloseModal,
  onTrigger,
  folderId
}: DocumentModalProps): React.JSX.Element {
  const [searchTerm, setSearchTerm] = useState('')
  const { documentsNotInFolder, isLoading, handlePageUpdate, page, totalPages, setPage, refetch } =
    useAvailableDocuments(folderId, searchTerm)

  const handleAddDocument = async (documentId: number): Promise<void> => {
    try {
      const result = await window.api.folder.addDocument(folderId, documentId)
      if (!result.success) throw new Error('Ajout refusé')
      onTrigger()
      onCloseModal()
    } catch {
      toast.error("Impossible d'ajouter ce document.")
    }
  }

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>): void => {
    e.preventDefault()
    setPage(1)
    refetch()
  }

  return (
    <div className="inset-0 fixed bg-black/50 z-10 flex justify-center items-center">
      <div className="basis-2xl bg-white p-6 rounded-lg">
        <div className="mb-2 flex justify-between items-center">
          <h3 className="font-bold text-xl">Ajouter un document</h3>
          <button
            type="button"
            onClick={onCloseModal}
            className="border border-border-primary
          hover:bg-gray-50 transition-colors rounded-lg p-2 cursor-pointer"
          >
            <X />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="px-3 border-2 border-border-primary rounded-lg bg-white relative 
          flex items-center gap-3 focus-within:border-blue-300 mb-2"
        >
          <Glass className="w-5 h-5 text-gray-400" />
          <input
            onChange={(e) => setSearchTerm(e.target.value)}
            type="text"
            placeholder="Rechercher par nom"
            className="w-full py-3"
          />
        </form>

        <div className="mb-4 space-y-2 max-h-100 overflow-y-auto">
          {isLoading ? (
            <p className="text-center text-gray-secondary my-12">Chargement</p>
          ) : documentsNotInFolder.length === 0 ? (
            <p className="text-center text-gray-secondary my-12">
              Tous vos documents sont déjà dans ce dossier
            </p>
          ) : (
            documentsNotInFolder.map((doc) => (
              <Document key={doc.id} doc={doc} onAdd={handleAddDocument} />
            ))
          )}
        </div>

        <Paginate onPageUpdate={handlePageUpdate} page={page} totalPages={totalPages} />
      </div>
    </div>
  )
}

type Props = {
  doc: DocumentType
  onAdd: (id: number) => void
}

function Document({ doc, onAdd }: Props): React.JSX.Element {
  return (
    <div
      onClick={() => onAdd(doc.id)}
      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg
      hover:bg-gray-100 transition-colors cursor-pointer"
    >
      <div className="flex gap-2 w-full">
        <div className="w-10 h-10 bg-blue-100 flex items-center justify-center rounded-md gap-2">
          <FolderIcon size={20} className="fill-blue-600 stroke-blue-600 shrink-0" />
        </div>
        <div className="flex justify-between items-center w-full">
          <div className="flex flex-col">
            <p className="text-sm font-medium">{doc.filename}</p>
            <p className="text-xs">{new Date(doc.created_at).toLocaleDateString('fr-FR')}</p>
          </div>
          <Plus className="text-blue-300" />
        </div>
      </div>
    </div>
  )
}
