import { Sidebar } from '@renderer/components/sidebar'
import { Button } from '@renderer/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger
} from '@renderer/components/ui/dialog'
import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import type { SelectedFiles } from 'src/main/services/document/document.type'

export default function RootLayout(): React.JSX.Element {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<SelectedFiles[]>([])

  useEffect(() => {
    const desktopView = window.matchMedia('(min-width: 768px)')
    const closeOnDesktop = (event: MediaQueryListEvent): void => {
      if (event.matches) setIsSidebarOpen(false)
    }

    desktopView.addEventListener('change', closeOnDesktop)
    return () => desktopView.removeEventListener('change', closeOnDesktop)
  }, [])

  return (
    <>
      <Sidebar className="max-md:hidden" />
      <main className="flex-1 p-8 bg-main-bg overflow-y-auto">
        <Dialog open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mb-4 md:hidden"
              aria-label="Ouvrir le menu"
            >
              <Menu />
            </Button>
          </DialogTrigger>
          <DialogContent
            showCloseButton={false}
            aria-describedby={undefined}
            className="top-0 bottom-0 left-0 flex w-64 max-w-[calc(100vw-2rem)] translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-white p-0 shadow-xl md:hidden"
          >
            <DialogTitle className="sr-only">Navigation</DialogTitle>
            <DialogClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="m-2 self-end"
                aria-label="Fermer le menu"
              >
                <X />
              </Button>
            </DialogClose>
            <Sidebar
              className="w-full flex-1 border-r-0"
              onNavigate={() => setIsSidebarOpen(false)}
            />
          </DialogContent>
        </Dialog>
        <Outlet context={{ selectedFiles, setSelectedFiles }} />
      </main>
    </>
  )
}
