import { useAuth } from '@/hooks/AuthProvider'
import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Bell, Menu, Moon, Search, Settings, Sun, UserRound } from 'lucide-react'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { useDismiss } from '@/hooks/useDismiss'
import { Button } from '@/components/common/Button'
import { cn } from '@/utils/cn'
import { titleForPath } from './navigation'
import { UserAvatar } from './UserAvatar'

function SearchForm() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/transactions?q=${encodeURIComponent(q)}` : '/transactions')
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="relative hidden w-full max-w-xs md:block">
      <label htmlFor="global-search" className="sr-only">
        Search transactions
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        id="global-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search transactions…"
        className="h-10 w-full rounded-lg border border-border bg-muted/60 pr-3 pl-9 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-card focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
      />
    </form>
  )
}

function NotificationsMenu() {
  const { notifications, markAllNotificationsRead } = usePreferences()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)
  const unread = notifications.filter((n) => !n.read).length

  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        className="relative"
      >
        <Bell />
        {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-card" />}
      </Button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] animate-fade-up overflow-hidden rounded-xl border border-border bg-card shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-bold">Notifications</p>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unread === 0}
              className="text-xs font-semibold text-primary-strong hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              Mark all as read
            </button>
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {notifications.map((n) => (
              <li key={n.id} className="flex gap-3 border-b border-border px-4 py-3 last:border-0">
                <span
                  className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')}
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-0.5">
                  <p className="text-sm font-semibold">
                    {n.title}
                    {!n.read && <span className="sr-only"> (unread)</span>}
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{n.body}</p>
                  <p className="text-xs text-muted-foreground">{n.time}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="bg-muted/50 px-4 py-2 text-xs text-muted-foreground">Sample notifications for the prototype.</p>
        </div>
      )}
    </div>
  )
}

function ProfileMenu() {
  const { profile } = usePreferences()
  const { signOut, status } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  const itemClass =
    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label="Open profile menu"
        className="flex items-center rounded-full transition-opacity hover:opacity-90"
      >
        <UserAvatar name={profile.name} />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-60 animate-fade-up rounded-xl border border-border bg-card p-1.5 shadow-xl">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-bold">{profile.name}</p>
            <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
          </div>
          <div className="my-1 h-px bg-border" />
          <Link to="/settings" onClick={close} className={itemClass}>
            <UserRound aria-hidden="true" /> Profile
          </Link>
          <Link to="/settings" onClick={close} className={itemClass}>
            <Settings aria-hidden="true" /> Settings
          </Link>
          {status === 'authenticated' && (
            <button
              type="button"
              className={itemClass}
              onClick={async () => {
                await signOut()
                close()
                navigate('/login', { replace: true })
              }}
            >
              Sign out
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const { pathname } = useLocation()
  const { resolvedTheme, toggleTheme } = usePreferences()
  const isDark = resolvedTheme === 'dark'

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md md:px-6 lg:px-8">
      <Button
        variant="ghost"
        size="icon"
        className="-ml-2 lg:hidden"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
        aria-controls="mobile-navigation"
      >
        <Menu />
      </Button>
      <p className="truncate text-base font-bold tracking-tight md:text-lg" aria-live="polite">
        {titleForPath(pathname)}
      </p>
      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <SearchForm />
        <Link
          to="/transactions"
          aria-label="Search transactions"
          className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
        >
          <Search className="size-4" />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? <Sun /> : <Moon />}
        </Button>
        <NotificationsMenu />
        <ProfileMenu />
      </div>
    </header>
  )
}
