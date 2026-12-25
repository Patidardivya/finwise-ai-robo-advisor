import { Plus, Sparkles } from 'lucide-react'
import type { MonthSummary } from '@/types/finance'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { Button, ButtonLink } from '@/components/common/Button'
import { formatMonth, formatPercent } from '@/utils/format'
import { subtractMoney } from '@/utils/money'

function greeting(hour: number) {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

interface CashFlowHeroProps {
  summary: MonthSummary
  essentials: number
  onAddTransaction: () => void
}

/**
 * Signature element of the dashboard: one bar that splits this month's income
 * into essentials, everything else, and what was kept.
 */
export function CashFlowHero({ summary, essentials, onAddTransaction }: CashFlowHeroProps) {
  const { profile, money } = usePreferences()
  const firstName = profile.name.split(' ')[0] || 'there'
  const base = Math.max(summary.income, summary.expenses, 1)
  const flexible = Math.max(0, subtractMoney(summary.expenses, essentials))
  const kept = Math.max(0, summary.net)

  const segments = [
    { key: 'essentials', label: 'Essentials', amount: essentials, className: 'bg-inverse-foreground/85' },
    { key: 'flexible', label: 'Everything else', amount: flexible, className: 'bg-inverse-muted' },
    { key: 'kept', label: 'Kept', amount: kept, className: 'bg-primary' },
  ]

  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden rounded-2xl bg-inverse p-6 text-inverse-foreground shadow-card md:p-8"
    >
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex max-w-xl flex-col gap-3">
          <p className="text-sm font-semibold text-inverse-muted">{formatMonth(summary.month, 'long')} at a glance</p>
          <h1 id="hero-title" className="text-2xl font-extrabold tracking-tight text-balance md:text-3xl">
            {greeting(new Date().getHours())}, {firstName}.
          </h1>
          <p className="text-sm leading-relaxed text-pretty text-inverse-foreground/80 md:text-base">
            {summary.net >= 0 ? (
              <>
                So far this month you’ve earned{' '}
                <strong className="font-mono font-semibold text-inverse-foreground">{money(summary.income, { decimals: false })}</strong> and spent{' '}
                <strong className="font-mono font-semibold text-inverse-foreground">{money(summary.expenses, { decimals: false })}</strong>, keeping{' '}
                <strong className="font-mono font-semibold text-primary">{money(summary.net, { decimals: false })}</strong>
                {summary.savingsRate !== null && <> ({formatPercent(summary.savingsRate)} of income)</>}.
              </>
            ) : (
              <>
                Spending this month is{' '}
                <strong className="font-mono font-semibold text-inverse-foreground">{money(-summary.net, { decimals: false })}</strong> above
                income so far. That can happen in months with larger one-off costs.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onAddTransaction}>
            <Plus aria-hidden="true" />
            Add transaction
          </Button>
          <ButtonLink
            to="/mentor"
            variant="secondary"
            className="border-inverse-muted/40 bg-transparent text-inverse-foreground hover:bg-inverse-foreground/10"
          >
            <Sparkles aria-hidden="true" />
            Ask the mentor
          </ButtonLink>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs font-semibold text-inverse-muted">
          <span>Where this month’s income went</span>
          <span className="tabular font-mono">{money(summary.income, { decimals: false })} income</span>
        </div>
        <div
          className="flex h-3 w-full gap-1 overflow-hidden rounded-full"
          role="img"
          aria-label={segments.map((s) => `${s.label}: ${money(s.amount, { decimals: false })}`).join(', ')}
        >
          {segments
            .filter((s) => s.amount > 0)
            .map((s) => (
              <span
                key={s.key}
                className={`${s.className} h-full rounded-full transition-[width] duration-700`}
                style={{ width: `${(s.amount / base) * 100}%` }}
              />
            ))}
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {segments.map((s) => (
            <li key={s.key} className="flex items-center gap-2 text-sm">
              <span className={`size-2.5 rounded-full ${s.className}`} aria-hidden="true" />
              <span className="text-inverse-foreground/75">{s.label}</span>
              <span className="tabular font-mono font-semibold">{money(s.amount, { decimals: false })}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-inverse-muted">Essentials = housing, groceries, utilities, transport and health. Illustrative sample data.</p>
      </div>
    </section>
  )
}
