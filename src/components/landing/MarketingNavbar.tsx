import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Menu, X } from 'lucide-react'
import { ButtonLink } from '@/components/common/Button'
import { Logo } from '@/components/layout/Logo'

const LINKS = [
  { href: '#top', label: 'Home' },
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#education-preview', label: 'Financial Education' },
  { href: '#about-us', label: 'About Us' },
  { href: '#contact', label: 'Contact' },
]

export function MarketingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let previousState = false
    function updateScrollState() {
      const nextState = window.scrollY > 8
      if (nextState === previousState) return
      previousState = nextState
      setScrolled(nextState)
    }

    updateScrollState()
    window.addEventListener('scroll', updateScrollState, { passive: true })
    return () => window.removeEventListener('scroll', updateScrollState)
  }, [])

  function closeMenu() {
    setMobileOpen(false)
  }

  return (
    <header className={`sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-lg transition-shadow duration-300 ${scrolled ? 'shadow-card' : 'shadow-none'}`}>
      <nav aria-label="Public navigation" className="mx-auto flex h-16 max-w-screen-2xl items-center gap-4 px-4 md:px-6 lg:px-8">
        <Link to="/" aria-label="FinWise AI home" onClick={closeMenu} className="shrink-0 rounded-lg">
          <Logo />
        </Link>
        <div className="ml-auto hidden items-center gap-5 lg:flex">
          {LINKS.map(({ href, label }) => (
            <a key={href} href={href} className="landing-nav-link text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
              {label}
            </a>
          ))}
        </div>
        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <ButtonLink to="/login" variant="ghost" size="sm" className="landing-action">Sign In</ButtonLink>
          <ButtonLink to="/login?mode=register" size="sm" className="landing-action">Get Started</ButtonLink>
        </div>
        <ButtonLink to="/login" variant="ghost" size="sm" className="landing-action ml-auto hidden sm:inline-flex lg:hidden">Sign In</ButtonLink>
        <button
          type="button"
          className="landing-action ml-auto flex size-10 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring sm:ml-0 lg:hidden"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          aria-controls="mobile-marketing-navigation"
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </nav>
      <div
        id="mobile-marketing-navigation"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
        className={`landing-mobile-menu lg:hidden ${mobileOpen ? 'is-open' : ''}`}
      >
        <div className="landing-mobile-menu__inner border-t border-border bg-card px-4 py-4 shadow-card">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {LINKS.map(({ href, label }) => (
              <a
                key={href}
                href={href}
                onClick={closeMenu}
                className="landing-nav-link rounded-lg px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {label}
              </a>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <ButtonLink to="/login" variant="secondary" className="landing-action" onClick={closeMenu}>Sign In</ButtonLink>
              <ButtonLink to="/login?mode=register" className="landing-action" onClick={closeMenu}>Get Started</ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
