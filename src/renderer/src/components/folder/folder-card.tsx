import { memo } from 'react'
import { FolderIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { LibraryFolder } from '../../../../shared/folders'
import { FolderMenu } from './menu'

interface FolderCardProps {
  folder: LibraryFolder
  onSelectFolder: (folder: LibraryFolder, purpose: 'delete' | 'edit') => void
  variant?: 'root' | 'subfolder'
}

export const FolderCard = memo(function FolderCard({
  folder,
  onSelectFolder,
  variant = 'root'
}: FolderCardProps): React.JSX.Element {
  const navigate = useNavigate()
  const isRoot = variant === 'root'
  return (
    <div
      onClick={() => navigate(`/folders/${folder.id}`)}
      className="p-5 border border-border-primary rounded-lg bg-white hover:shadow-md cursor-pointer transition-all duration-200 relative"
    >
      <FolderMenu onSelectFolder={onSelectFolder} folder={folder} />
      <div className="w-11 h-11 bg-blue-100 flex items-center justify-center rounded-md mb-5">
        <FolderIcon size={20} className="fill-blue-600 stroke-blue-600" />
      </div>
      <p className="font-semibold mb-1 text-black-primary truncate">{folder.name}</p>
      {isRoot ? (
        <p className="text-xs">{new Date(folder.created_at).toLocaleDateString('fr-FR')}</p>
      ) : (
        <p className="text-xs flex gap-1">
          <span>{new Date(folder.created_at).toLocaleDateString('fr-FR')}</span>
        </p>
      )}
    </div>
  )
})
