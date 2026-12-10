import { EllipsisVertical, SquarePen, Trash2 } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import type { LibraryFolder } from '../../../../shared/folders'

interface MenuProps {
  onSelectFolder: (folder: LibraryFolder, purpose: 'delete' | 'edit') => void
  folder: LibraryFolder
}

export function FolderMenu({ onSelectFolder, folder }: MenuProps): React.JSX.Element {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Options du dossier ${folder.name}`}
          className="absolute top-3 right-3 z-10 flex size-8 cursor-pointer items-center
            justify-center rounded-md text-gray-secondary hover:bg-gray-100 hover:text-black-primary
            focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
        >
          <EllipsisVertical size={18} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-48" align="end">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectFolder(folder, 'edit')}
            className="flex w-full cursor-pointer items-center gap-2 rounded-md p-2 text-left text-sm
              text-black-primary hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-400
              focus-visible:outline-none"
          >
            <SquarePen className="text-gray-secondary" size={17} aria-hidden="true" />
            Renommer
          </button>
          <button
            type="button"
            onClick={() => onSelectFolder(folder, 'delete')}
            className="flex w-full cursor-pointer items-center gap-2 rounded-md p-2 text-left text-sm
              text-red-600 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-blue-400
              focus-visible:outline-none"
          >
            <Trash2 size={17} aria-hidden="true" />
            Supprimer
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
