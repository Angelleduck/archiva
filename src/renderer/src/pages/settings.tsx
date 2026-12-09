import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

export default function Settings(): React.JSX.Element {
  const [path, setPath] = useState('')
  const [moving, setMoving] = useState(false)

  useEffect(() => {
    let active = true
    async function fetchData(): Promise<void> {
      try {
        const res = await window.api.store.get()
        if (!active) return
        if (res.success) {
          setPath(res.data)
          if (res.warning) toast.error(res.warning, { duration: 8000 })
        } else {
          toast.error("Impossible de charger l'emplacement des documents.")
        }
      } catch {
        if (active) toast.error("Impossible de charger l'emplacement des documents.")
      }
    }
    void fetchData()
    return () => {
      active = false
    }
  }, [])

  const handleUpdateLocation = async (): Promise<void> => {
    setMoving(true)
    try {
      const result = await window.api.store.update()
      if (!result) return
      if (!result.success) {
        toast.error(result.message, { duration: 8000 })
        return
      }
      setPath(result.path)
      if (result.warning) toast.error(result.warning, { duration: 8000 })
      else toast.success('Les documents ont été déplacés.')
    } catch {
      toast.error('Impossible de déplacer les documents.')
    } finally {
      setMoving(false)
    }
  }
  return (
    <div className="bg-white rounded-md border border-gray-200">
      <div className="border-b border-gray-200 flex gap-2">
        <p className="px-10 py-2.5 border-b-2 border-blue-400 ">Document</p>
      </div>
      <div className="p-5">
        <h2 className="text-lg font-medium text-black-primary mb-2">Emplacement</h2>
        <div className="bg-gray-100 p-5 flex justify-between rounded-md">
          <div>
            <h3 className="font-medium text-black-primary">
              Changer l&apos;emplacement des documents
            </h3>
            <p className="text-sm text-gray-secondary break-all">Emplacement actuel : {path}</p>
            {moving && <p className="text-sm text-gray-secondary">Déplacement en cours…</p>}
          </div>
          <button
            onClick={handleUpdateLocation}
            disabled={moving}
            className="bg-blue-300 hover:bg-blue-400 transition px-4
            py-2 rounded-md text-white cursor-pointer"
          >
            {moving ? 'Déplacement…' : 'Changer'}
          </button>
        </div>
      </div>
    </div>
  )
}
