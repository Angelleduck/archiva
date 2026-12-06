import { cn } from '@renderer/lib/utils'
import { Download, FileText, Folder, House, LogOut, Settings } from 'lucide-react'
import type { HTMLAttributes } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@renderer/auth/auth-context'
import toast from 'react-hot-toast'

interface SidebarProps extends HTMLAttributes<HTMLDivElement> {
  onNavigate?: () => void
}

export function Sidebar({ className, onNavigate }: SidebarProps): React.JSX.Element {
  const { status, logout } = useAuth()
  const navigate = useNavigate()
  const handleLogout = async (): Promise<void> => {
    try {
      await logout()
      onNavigate?.()
      navigate('/login', { replace: true })
    } catch {
      toast.error('Impossible de verrouiller l’application.')
    }
  }
  return (
    <div className={cn('w-64 flex flex-col p-4 gap-4 border-r border-border-primary', className)}>
      <NavItem href="/" onNavigate={onNavigate}>
        <House size={20} className="shrink-0" />
        Accueil
      </NavItem>
      <NavItem href="/documents" onNavigate={onNavigate}>
        <FileText size={20} className="shrink-0" />
        Documents
      </NavItem>
      <NavItem href="/import" onNavigate={onNavigate}>
        <Download size={20} className="shrink-0" />
        Importer
      </NavItem>
      <NavItem href="/folders" onNavigate={onNavigate}>
        <Folder size={20} className="shrink-0" />
        Dossiers
      </NavItem>
      <hr className="border-border-primary" />
      <NavItem href="/settings" onNavigate={onNavigate}>
        <Settings />
        Paramètre
      </NavItem>
      <div className="mt-auto border-t border-border-primary pt-4">
        <p className="mb-2 truncate px-4 text-sm text-gray-secondary">{status.username}</p>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-md px-4 py-1.5 text-gray-secondary hover:bg-gray-100"
        >
          <LogOut size={20} />
          Se déconnecter
        </button>
      </div>
    </div>
  )
}

interface NavItemProps {
  children: React.ReactNode
  href: string
  onNavigate?: () => void
}

function NavItem({ children, href, onNavigate }: NavItemProps): React.JSX.Element {
  return (
    <NavLink
      className="flex items-center gap-3 text-gray-secondary rounded-md px-4 py-1.5 
      hover:bg-gray-100 hover:text-gray-tertiary hover:[&>svg]:text-blue-400"
      to={href}
      onClick={onNavigate}
    >
      {children}
    </NavLink>
  )
}
