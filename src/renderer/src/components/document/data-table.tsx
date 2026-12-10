import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  useReactTable
} from '@tanstack/react-table'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { useState } from 'react'
import { Button } from '../ui/button'
import type { LibraryDocument } from '../../../../shared/documents'
import toast from 'react-hot-toast'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/dialog'

interface DataTableProps {
  columns: ColumnDef<LibraryDocument>[]
  data: LibraryDocument[]
  isLoading?: boolean
  emptyMessage?: string
  onRefresh: (deletedCount?: number) => void
}

export function DataTable({
  columns,
  data,
  isLoading = false,
  emptyMessage = 'Aucun document à afficher.',
  onRefresh
}: DataTableProps): React.JSX.Element {
  const [rowSelection, setRowSelection] = useState({})
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const table = useReactTable({
    data,
    columns,
    getRowId: (document) => String(document.id),
    getCoreRowModel: getCoreRowModel(),
    onRowSelectionChange: setRowSelection,
    onColumnFiltersChange: setColumnFilters,
    state: {
      rowSelection,
      columnFilters
    }
  })

  // Only visible, currently loaded documents may be deleted. Never cache a
  // selection snapshot from a previous page or search result.
  const selectedRows = table.getSelectedRowModel().rows.map((row) => row.original)

  const handleDeleteFile = async (): Promise<void> => {
    if (deleting) return
    setDeleting(true)
    try {
      const result = await window.api.document.delete(selectedRows)
      if (!result.success) {
        toast.error(result.message || 'Impossible de supprimer les documents.')
        return
      }
      toast.success(result.message || 'Documents supprimés.')
      if (result.warning) toast(result.warning, { icon: '⚠️' })
      setConfirmDelete(false)
      onRefresh(selectedRows.length)
      setRowSelection({})
    } catch {
      toast.error('Impossible de supprimer les documents.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-[10px] border border-border-primary bg-white">
      <Dialog
        open={confirmDelete}
        onOpenChange={(open) => {
          if (!deleting) setConfirmDelete(open)
        }}
      >
        <DialogContent>
          <DialogTitle>Supprimer {selectedRows.length} document(s) ?</DialogTitle>
          <DialogDescription>
            Les fichiers stockés dans la bibliothèque seront supprimés et retirés de tous leurs
            dossiers. Les fichiers en dehors de la bibliothèque ne seront pas modifiés.
            <span className="mt-2 block max-h-32 overflow-auto">
              {selectedRows.map((document) => document.filename).join(', ')}
            </span>
          </DialogDescription>
          <DialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setConfirmDelete(false)}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={deleting || selectedRows.length === 0}
              onClick={handleDeleteFile}
            >
              {deleting ? 'Suppression…' : 'Supprimer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-border-primary px-4 py-3">
        <p className="text-sm text-gray-secondary" role="status">
          {isLoading
            ? 'Chargement des documents…'
            : `${selectedRows.length} document(s) sélectionné(s) sur ${data.length} sur cette page`}
        </p>
        {selectedRows.length > 0 && !isLoading && (
          <Button
            type="button"
            variant="destructive"
            onClick={() => setConfirmDelete(true)}
            disabled={deleting}
          >
            Supprimer la sélection
          </Button>
        )}
      </div>
      <div aria-busy={isLoading}>
        <Table>
          <TableHeader className="bg-gray-50">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id} className="px-4 text-gray-secondary">
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center text-gray-secondary"
                >
                  Chargement des documents…
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && 'selected'}
                  className="hover:bg-gray-50 data-[state=selected]:bg-blue-50"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="px-4 py-3">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center text-gray-secondary"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
