import { useEffect, useRef } from 'react'
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { DashboardPreview } from '@/components/landing/DashboardPreview'
import { EarlyProductSection, EducationPreviewSection, AboutSection, FeaturesSection, FinalCtaSection, HowItWorksSection, MentorSection, ProblemSection, ProductPreviewSection, SolutionSection, TrustSection } from '@/components/landing/LandingSections'
import { MarketingFooter } from '@/components/landing/MarketingFooter'
import { MarketingNavbar } from '@/components/landing/MarketingNavbar'
import { USE_MOCK_API } from '@/services/apiClient'

export default function LandingPage() {
  const landingRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = landingRef.current
    if (
      !root ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    const groups = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal-stagger]'))
    const staggeredItems = groups.flatMap((group) => Array.from(group.children)).filter(
      (item): item is HTMLElement => item instanceof HTMLElement,
    )
    staggeredItems.forEach((item, index) => {
      item.setAttribute('data-reveal-item', '')
      item.style.setProperty('--reveal-delay', `${Math.min(index * 65, 260)}ms`)
    })

    const targets = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-reveal], [data-reveal-item], [data-chart-reveal], [data-progress-reveal]',
      ),
    )
    if (!targets.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' },
    )

    root.classList.add('landing-motion-ready')
    targets.forEach((target) => observer.observe(target))

    return () => {
      observer.disconnect()
      root.classList.remove('landing-motion-ready')
      targets.forEach((target) => target.classList.remove('is-visible'))
      staggeredItems.forEach((item) => {
        item.removeAttribute('data-reveal-item')
        item.style.removeProperty('--reveal-delay')
      })
    }
  }, [])

  return (
    <div id="top" ref={landingRef} className="landing-page min-h-dvh bg-background">
      <a
        href="#landing-main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <MarketingNavbar />
      <main id="landing-main">
        <section className="overflow-hidden px-4 pt-12 pb-16 md:px-6 md:pt-16 md:pb-20 lg:flex lg:min-h-[calc(100svh-4rem)] lg:items-center lg:pt-20" aria-labelledby="landing-heading">
          <div className="mx-auto grid w-full max-w-screen-2xl items-center gap-12 lg:grid-cols-[1fr_0.95fr]">
            <div className="flex flex-col items-start">
              <span data-reveal data-reveal-delay="1" className="inline-flex items-center gap-2 rounded-full border border-ai/20 bg-ai-soft/70 px-3 py-1.5 text-xs font-bold text-ai-foreground">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Clarity for your everyday money
              </span>
              <h1 id="landing-heading" data-reveal data-reveal-delay="2" className="mt-5 max-w-2xl text-4xl font-extrabold tracking-tight text-balance md:text-5xl lg:text-6xl">
                Take Control of Your Financial Future.
              </h1>
              <p data-reveal data-reveal-delay="3" className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground text-pretty md:text-lg">
                Understand your spending, build smarter saving habits, explore financial insights and improve your financial knowledge — all in one place.
              </p>
              <div data-reveal data-reveal-delay="4" className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/login?mode=register"
                  className="landing-action inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Get Started <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <a
                  href="#features"
                  className="landing-action inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Explore Features
                </a>
              </div>
              <p data-reveal data-reveal-delay="5" className="mt-5 flex items-center gap-2 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck className="size-4 shrink-0 text-primary-strong" aria-hidden="true" />
                Clear tools and learning to help you make informed choices — no guaranteed outcomes.
              </p>
              {USE_MOCK_API && <p className="mt-2 text-xs text-muted-foreground">Demo mode: registration is available as a preview only.</p>}
            </div>
            <div data-reveal data-reveal-delay="3" className="relative">
              <div className="absolute -top-8 -right-4 size-32 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
              <DashboardPreview compact />
            </div>
          </div>
        </section>
        <ProblemSection />
        <SolutionSection />
        <FeaturesSection />
        <HowItWorksSection />
        <EducationPreviewSection />
        <MentorSection />
        <ProductPreviewSection />
        <TrustSection />
        <EarlyProductSection />
        <AboutSection />
        <FinalCtaSection />
      </main>
      <MarketingFooter />
    </div>
  )
}
