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
import { formatSize } from '@renderer/helper/utils'
import type { Document } from 'src/main/services/document/document.type'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'

type ColumnOptions = {
  selectable?: boolean
  onRename?: (document: Document) => void
  onDelete?: (document: Document) => void
}

const handleOpenDocument = async (id: number): Promise<void> => {
  const result = await window.api.document.open(id)
  if (result.success === false && result.message) {
    toast.error(result.message)
  }
}

const selectionColumn: ColumnDef<Document> = {
  id: 'select',
  header: ({ table }) => (
    <Checkbox
      checked={
        table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')
      }
      onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
      aria-label="Select all"
    />
  ),
  cell: ({ row }) => (
    <Checkbox
      checked={row.getIsSelected()}
      onCheckedChange={(value) => row.toggleSelected(!!value)}
      aria-label="Select row"
    />
  ),
  enableSorting: false,
  enableHiding: false
}

export const getColumns = ({
  selectable = true,
  onRename,
  onDelete
}: ColumnOptions = {}): ColumnDef<Document>[] => [
  ...(selectable ? [selectionColumn] : []),
  {
    accessorKey: 'filename',
    header: 'Nom',
    cell: ({ row }) => {
      return (
        <Link
          to={`/documents/${row.original.id}/view`}
          className="block truncate max-w-[50ch] hover:underline hover:text-blue-400"
        >
          {row.getValue('filename')}
        </Link>
      )
    }
  },
  {
    accessorKey: 'size',
    header: () => <div className="">Taille</div>,
    cell: ({ row }) => {
      const value = row.getValue('size') as number
      return <div className="">{formatSize(value)}</div>
    }
  },
  {
    accessorKey: 'created_at',
    header: 'Date',
    cell: ({ row }) => {
      const date = new Date(row.getValue('created_at')).toLocaleDateString()
      return <div>{date}</div>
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
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-40" align="start">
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
                       <DropdownMenuItem
                         onSelect={() => handleOpenDocument(row.original.id)}
                       >
                         PDF viewer
                       </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>
                {onDelete && (
                  <DropdownMenuItem onSelect={() => onDelete(row.original)}>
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

{
  /* <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => {}}>Copy payment ID</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>View customer</DropdownMenuItem>
              <DropdownMenuItem>View payment details</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu> */
}
