import { formatFileSize } from '@renderer/lib/format'
import { File, Plus, X } from 'lucide-react'

import type { LibraryDocument } from '../../../../shared/folders'
import { Glass } from '../svg/glass'
import { Paginate } from '../paginate'
import { useNavigate } from 'react-router-dom'

interface DocumentSectionProps {
  folderDocuments: LibraryDocument[]
  documentCount: number
  page: number
  totalPages: number
  onPageUpdate: (page: number) => void
  onSearch: (search: string) => void
  handleRemoveDocument: (folderId: number, documentId: number) => Promise<void>
  folderId: number
  onOpenDocumentModal: () => void
}

export function DocumentSection({
  folderDocuments,
  documentCount,
  page,
  totalPages,
  onPageUpdate,
  onSearch,
  handleRemoveDocument,
  folderId,
  onOpenDocumentModal
}: DocumentSectionProps): React.JSX.Element {
  const navigate = useNavigate()

  return (
    <div
      className="p-5 border border-outline rounded-lg bg-surface
      transition-all duration-200 relative"
    >
      <div className="flex justify-between items-center mb-4">
        <h3 className="">Documents({documentCount})</h3>
        <button
          type="button"
          onClick={onOpenDocumentModal}
          className="flex gap-2 bg-brand py-2 rounded-lg hover:bg-brand-hover
                text-on-brand px-4 items-center cursor-pointer"
        >
          <Plus />
          Ajouter un document
        </button>
      </div>
      <div
        className="px-3 border-outline rounded-lg transition-all
      bg-surface relative flex items-center gap-3 focus-within:border-ring
        border-2 mb-4"
      >
        <Glass className="w-5 h-5 text-subtle" />
        <input
          onChange={(e) => onSearch(e.target.value)}
          type="text"
          placeholder="Rechercher par nom"
          className="w-full py-3"
        />
      </div>

      <div className="space-y-4 max-h-128 overflow-y-auto pr-2.5">
        {folderDocuments.map((doc) => (
          <div
            key={doc.id}
            onClick={() => {
              navigate(`/documents/${doc.id}/view`)
            }}
            className="flex items-center justify-between p-4 bg-page rounded-lg
                hover:bg-hover transition-colors cursor-pointer"
          >
            <div className="flex gap-2 w-full">
              <div className="w-10 h-10 bg-highlight flex items-center justify-center rounded-md gap-2">
                <File size={20} className="fill-link stroke-link shrink-0" />
              </div>
              <div className="flex justify-between items-center w-full">
                <div className="flex flex-col">
                  <p className="text-sm font-medium max-w-[80ch] truncate">{doc.filename}</p>
                  <p className="text-xs flex gap-1">
                    <span>{formatFileSize(doc.size)}</span>
                    <span>•</span>
                    <span>{new Date(doc.created_at).toLocaleDateString('fr-FR')}</span>
                  </p>
                </div>
                <X
                  onClick={(e) => {
                    e.stopPropagation()
                    handleRemoveDocument(folderId, doc.id)
                  }}
                  className="text-subtle hover:text-danger"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
      <Paginate page={page} totalPages={totalPages} onPageUpdate={onPageUpdate} />
    </div>
  )
}
