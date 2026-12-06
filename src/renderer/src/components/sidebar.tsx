import { cn } from '@renderer/lib/utils'
import { Download, FileText, Folder, House, Settings } from 'lucide-react'
import type { HTMLAttributes } from 'react'
import { NavLink } from 'react-router-dom'

interface SidebarProps extends HTMLAttributes<HTMLDivElement> {
  onNavigate?: () => void
}

export function Sidebar({ className, onNavigate }: SidebarProps): React.JSX.Element {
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
