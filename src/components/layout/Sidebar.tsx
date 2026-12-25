import { NavLink } from 'react-router'
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { cn } from '@/utils/cn'
import { Button } from '@/components/common/Button'
import { Logo } from './Logo'
import { NAV_ITEMS } from './navigation'
import { UserAvatar } from './UserAvatar'

interface SidebarProps {
  collapsed: boolean
  onToggleCollapsed: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon, ai }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={to === '/'}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors',
                collapsed && 'justify-center px-0',
                isActive
                  ? 'bg-primary-soft text-primary-strong'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-primary" aria-hidden="true" />
                )}
                <Icon className={cn('size-[18px] shrink-0', ai && !isActive && 'text-ai')} aria-hidden="true" />
                <span className={cn(collapsed && 'sr-only')}>{label}</span>
                {ai && !collapsed && (
                  <span className="ai-gradient ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-primary-foreground uppercase dark:text-[#0a111d]">
                    AI
                  </span>
                )}
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

function ProfileBlock({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { profile } = usePreferences()
  return (
    <NavLink
      to="/settings"
      onClick={onNavigate}
      title={collapsed ? profile.name : undefined}
      className={cn(
        'flex items-center gap-3 rounded-xl border border-border p-2.5 transition-colors hover:bg-muted',
        collapsed && 'justify-center border-transparent p-1',
      )}
    >
      <UserAvatar name={profile.name} />
      {!collapsed && (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-bold">{profile.name}</span>
          <span className="truncate text-xs text-muted-foreground">{profile.email}</span>
        </span>
      )}
      {collapsed && <span className="sr-only">Profile: {profile.name}</span>}
    </NavLink>
  )
}

export function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  return (
    <>
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[76px]' : 'w-64',
        )}
        aria-label="Main navigation"
      >
        <div className={cn('flex h-16 items-center px-5', collapsed && 'justify-center px-0')}>
          <NavLink to="/" aria-label="FinWise AI home">
            <Logo collapsed={collapsed} />
          </NavLink>
        </div>
        <nav className={cn('flex-1 overflow-y-auto px-3 py-4', collapsed && 'px-3')}>
          <NavList collapsed={collapsed} />
        </nav>
        <div className="flex flex-col gap-2 border-t border-border p-3">
          <ProfileBlock collapsed={collapsed} />
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className={cn('justify-start', collapsed && 'justify-center')}
          >
            {collapsed ? <ChevronsRight aria-hidden="true" /> : <ChevronsLeft aria-hidden="true" />}
            {!collapsed && 'Collapse'}
          </Button>
        </div>
      </aside>

      <div
        className={cn(
          'fixed inset-0 z-40 bg-[rgb(5_12_22/0.5)] backdrop-blur-[2px] transition-opacity lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        id="mobile-navigation"
        aria-label="Main navigation"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-2xl transition-transform duration-200 lg:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Logo />
          <Button variant="ghost" size="icon-sm" onClick={onCloseMobile} aria-label="Close navigation">
            <X />
          </Button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <NavList collapsed={false} onNavigate={onCloseMobile} />
        </nav>
        <div className="border-t border-border p-3">
          <ProfileBlock collapsed={false} onNavigate={onCloseMobile} />
        </div>
      </aside>
    </>
  )
}
