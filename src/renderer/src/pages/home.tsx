import { DataTable } from '@renderer/components/document/data-table'
import { getColumns } from '@renderer/components/document/columns'

import { StatsCard } from '@renderer/components/home/stats-card'
import { Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatSize } from '@renderer/helper/utils'

export default function Home(): React.JSX.Element {
  const [stats, setStats] = useState({
    totalDocuments: 0,
    totalFolders: 0,
    storageUsed: 0
  })

  const [documents, setDocuments] = useState<DocumentType[]>([])
  // const [showDeleteModal, setShowDeleteModal] = useState(false)
  // const [documentObject, setDocumentObject] = useState({ name: '', id: 0 })
  const [isLoading, setIsLoading] = useState(true)
  // const [showEdidtTitleModal, setShowEditTileModal] = useState(false)
  const [trigger, setTrigger] = useState(0)
  const [page, setPage] = useState(1)

  useEffect(() => {
    async function getAlldocument(): Promise<void> {
      const result = await window.api.document.getRecent()
      if (result.success === true) {
        setDocuments(result.data)
      }
      setIsLoading(false)
    }
    getAlldocument()
  }, [trigger, page])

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

  const handlePageUpdate = (selectedPage: number): void => {
    setPage(selectedPage)
  }

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>): void => {
    e.preventDefault()
    setPage(1)
    setTrigger((prev) => prev + 1)
  }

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
