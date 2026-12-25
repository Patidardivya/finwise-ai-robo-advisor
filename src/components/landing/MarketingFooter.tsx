import { Link } from 'react-router'
import { Logo } from '@/components/layout/Logo'

const YEAR = new Date().getFullYear()
const DISCLAIMER =
  'FinWise AI provides general financial management tools and educational information. It does not provide personalized investment, tax or professional financial advice.'

export function MarketingFooter() {
  return (
    <footer id="contact" className="scroll-mt-24 border-t border-border bg-card px-4 pt-10 pb-6 md:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-9 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="flex flex-col items-start gap-3">
            <Link to="/" aria-label="FinWise AI home"><Logo /></Link>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">Understand your money. Improve your financial decisions with clear tools and accessible learning.</p>
          </div>
          <div>
            <h2 className="text-sm font-extrabold">Product</h2>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
              <li><a href="/#features" className="landing-footer-link hover:text-foreground">Features</a></li>
              <li><a href="/#how-it-works" className="landing-footer-link hover:text-foreground">How It Works</a></li>
              <li><Link to="/dashboard" className="landing-footer-link hover:text-foreground">Dashboard demo</Link></li>
              <li><Link to="/education" className="landing-footer-link hover:text-foreground">Financial Education</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-extrabold">Explore</h2>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
              <li><a href="/#about-us" className="landing-footer-link hover:text-foreground">About Us</a></li>
              <li><a href="/#contact" className="landing-footer-link hover:text-foreground">Contact Us</a></li>
              <li><Link to="/login" className="landing-footer-link hover:text-foreground">Sign In</Link></li>
              <li><Link to="/login?mode=register" className="landing-footer-link hover:text-foreground">Get Started</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-extrabold">Contact</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Verified contact details will be added here when provided by the FinWise AI team.</p>
          </div>
        </div>
        <div className="mt-8 border-t border-border pt-5">
          <p id="privacy-note" className="text-xs leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Privacy Policy:</strong> A full privacy notice has not yet been provided. This prototype uses illustrative data; avoid entering real sensitive financial details.
          </p>
          <p id="terms-note" className="mt-2 text-xs leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Terms and Conditions:</strong> Full terms have not yet been provided. The product is a prototype and its sample features are for demonstration and education.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{DISCLAIMER}</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
            <p>© {YEAR} FinWise AI. All rights reserved.</p>
            <div className="flex gap-4">
              <a href="#privacy-note" className="landing-footer-link hover:text-foreground">Privacy Policy</a>
              <a href="#terms-note" className="landing-footer-link hover:text-foreground">Terms and Conditions</a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
