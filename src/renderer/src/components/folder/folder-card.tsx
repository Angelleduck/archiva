import { memo } from 'react'
import { FolderIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LibraryFolder } from '../../../../shared/folders'
import { FolderMenu } from './menu'

interface FolderCardProps {
  folder: LibraryFolder
  onSelectFolder: (folder: LibraryFolder, purpose: 'delete' | 'edit') => void
}

export const FolderCard = memo(function FolderCard({
  folder,
  onSelectFolder
}: FolderCardProps): React.JSX.Element {
  return (
    <article
      className="relative min-w-0 rounded-[10px] border border-border-primary bg-white
        transition-colors hover:border-blue-200 focus-within:border-blue-300"
    >
      <FolderMenu onSelectFolder={onSelectFolder} folder={folder} />
      <Link
        to={`/folders/${folder.id}`}
        className="block rounded-[10px] p-4 focus-visible:ring-2 focus-visible:ring-blue-400
          focus-visible:outline-none"
      >
        <span className="mb-5 flex size-10 items-center justify-center rounded-lg bg-blue-50 text-blue-500">
          <FolderIcon size={20} aria-hidden="true" />
        </span>
        <span className="block truncate text-base font-medium text-black-primary" title={folder.name}>
          {folder.name}
        </span>
        <span className="mt-1 block text-xs text-gray-secondary">
          {new Date(folder.created_at).toLocaleDateString('fr-FR')}
        </span>
      </Link>
    </article>
  )
})
