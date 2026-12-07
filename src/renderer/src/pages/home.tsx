import { DataTable } from '@renderer/components/document/data-table'
import { getColumns } from '@renderer/components/document/columns'

import { useEffect, useState } from 'react'
import { formatSize } from '@renderer/helper/utils'
import type { Document as DocumentType } from 'src/main/services/document/document.type'

export default function Home(): React.JSX.Element | null {
  const [stats, setStats] = useState({
    totalDocuments: 0,
    totalFolders: 0,
    storageUsed: 0
  })

  const [documents, setDocuments] = useState<DocumentType[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [trigger, setTrigger] = useState(0)

  useEffect(() => {
    async function getAlldocument(): Promise<void> {
      const result = await window.api.document.getRecent()
      if (result.success === true) {
        setDocuments(result.data)
      }
      setIsLoading(false)
    }
    getAlldocument()
  }, [trigger])

  useEffect(() => {
    async function getStats(): Promise<void> {
      const res = await window.api.document.stats()

      if (res.success) {
        setStats({
          totalDocuments: res.data.total_file,
          totalFolders: res.data.total_folder,
          storageUsed: res.data.total_size
        })
      }
    }
    getStats()
  }, [])

  const handleTrigger = (): void => {
    setTrigger((prev) => prev + 1)
  }

  if (isLoading) return null

  // <StatsCard />
  return (
    <>
      <div className="grid lg:grid-cols-4 grid-cols-1 gap-4 mb-10">
        <div className="flex gap-2 items-center border rounded-md px-6 py-4">
          <span className="font-light text-2xl">{stats.totalFolders}</span>
          <span>dossiers</span>
        </div>
        <div className="flex gap-2 items-center border rounded-md px-6 py-4">
          <span className="font-light text-2xl">{stats.totalDocuments}</span>
          <span>documents</span>
        </div>
        <div className="flex gap-2 items-center border rounded-md px-6 py-4">
          <span className="font-light text-2xl">{formatSize(stats.storageUsed)}</span>
          <span>total size</span>
        </div>
      </div>
      <div>
        <h2 className="text-lg font-semibold mb-4">document importer recemment</h2>

        <DataTable
          columns={getColumns({ selectable: false })}
          data={documents}
          onTrigger={handleTrigger}
        />
      </div>
    </>
  )
}
