import type { ColumnDef } from '@tanstack/react-table'

import { MoreHorizontal } from 'lucide-react'

import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from '../ui/dropdown-menu'

import { Checkbox } from '../ui/checkbox'
import { formatFileSize } from '@renderer/lib/format'
import type { LibraryDocument } from '../../../../shared/documents'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'

type ColumnOptions = {
  selectable?: boolean
  onRename?: (document: LibraryDocument) => void
  onDelete?: (document: LibraryDocument) => void
}

const handleOpenDocument = async (id: number): Promise<void> => {
  const result = await window.api.document.open(id)
  if (result.success === false && result.message) {
    toast.error(result.message)
  }
}

const selectionColumn: ColumnDef<LibraryDocument> = {
  id: 'select',
  header: ({ table }) => (
    <Checkbox
      checked={
        table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')
      }
      onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
      aria-label="Sélectionner tous les documents de cette page"
    />
  ),
  cell: ({ row }) => (
    <Checkbox
      checked={row.getIsSelected()}
      onCheckedChange={(value) => row.toggleSelected(!!value)}
      aria-label={`Sélectionner ${row.original.filename}`}
    />
  ),
  enableSorting: false,
  enableHiding: false
}

export const getColumns = ({
  selectable = true,
  onRename,
  onDelete
}: ColumnOptions = {}): ColumnDef<LibraryDocument>[] => [
  ...(selectable ? [selectionColumn] : []),
  {
    accessorKey: 'filename',
    header: 'Nom',
    cell: ({ row }) => {
      return (
        <Link
          to={`/documents/${row.original.id}/view`}
          title={row.original.filename}
          className="block max-w-[50ch] truncate rounded-sm text-base text-black-primary
            hover:text-blue-600 focus-visible:ring-2 focus-visible:ring-blue-400
            focus-visible:outline-none"
        >
          {row.getValue('filename')}
        </Link>
      )
    }
  },
  {
    accessorKey: 'size',
    header: 'Taille',
    cell: ({ row }) => {
      const value = row.getValue('size') as number
      return <div className="text-sm text-gray-secondary">{formatFileSize(value)}</div>
    }
  },
  {
    accessorKey: 'created_at',
    header: 'Date d’ajout',
    cell: ({ row }) => {
      const date = new Date(row.getValue('created_at')).toLocaleDateString('fr-FR')
      return <div className="text-sm text-gray-secondary">{date}</div>
    }
  },
  {
    id: 'actions',
    header: () => <div className="text-right">Actions</div>,
    cell: ({ row }) => {
      return (
        <div className="text-right">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Options pour {row.original.filename}</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48" align="end">
              <DropdownMenuGroup>
                {onRename && (
                  <DropdownMenuItem onSelect={() => onRename(row.original)}>
                    Renommer le document
                  </DropdownMenuItem>
                )}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Ouvrir avec</DropdownMenuSubTrigger>
                  <DropdownMenuPortal>
                    <DropdownMenuSubContent>
                      <DropdownMenuItem onSelect={() => handleOpenDocument(row.original.id)}>
                        Application PDF par défaut
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>
                {onDelete && (
                  <DropdownMenuItem
                    onSelect={() => onDelete(row.original)}
                    className="text-red-600 focus:bg-red-50 focus:text-red-600"
                  >
                    Supprimer
                  </DropdownMenuItem>
                )}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )
    }
  }
]
