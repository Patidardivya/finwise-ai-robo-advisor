import { ArrowDownLeft, ArrowUpRight, CheckCircle2, GraduationCap, Sparkles } from 'lucide-react'
import { Card, CardBody } from '@/components/common/Card'
import { ProgressBar } from '@/components/common/ProgressBar'

const CHART_DATA = [
  { month: 'Jul', income: 66, expense: 46 },
  { month: 'Aug', income: 72, expense: 50 },
  { month: 'Sep', income: 68, expense: 48 },
  { month: 'Oct', income: 82, expense: 58 },
  { month: 'Nov', income: 76, expense: 53 },
  { month: 'Dec', income: 88, expense: 61 },
]

interface DashboardPreviewProps {
  compact?: boolean
}

export function DashboardPreview({ compact = false }: DashboardPreviewProps) {
  return (
    <div data-reveal className="relative mx-auto w-full max-w-2xl">
      <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-primary/15 via-transparent to-ai/15 blur-xl" aria-hidden="true" />
      <Card className="landing-hover-card relative overflow-hidden border-border/80 bg-card/95 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3 md:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-inverse text-primary">
              <span className="text-sm font-black">F</span>
            </span>
            <div>
              <p className="text-xs font-extrabold">Money overview</p>
              <p className="text-[10px] text-muted-foreground">Illustrative sample data</p>
            </div>
          </div>
          <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[10px] font-bold text-primary-strong">DEMO</span>
        </div>
        <CardBody className="gap-3 p-4 md:gap-4 md:p-5">
          <div className="grid grid-cols-2 gap-2.5">
            <div data-reveal className="landing-hover-card rounded-xl border border-border bg-background p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground">
                <ArrowDownLeft className="size-3 text-primary-strong" aria-hidden="true" /> Monthly income
              </p>
              <p className="mt-1 tabular text-base font-extrabold md:text-lg">₹65,000</p>
            </div>
            <div data-reveal className="landing-hover-card rounded-xl border border-border bg-background p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground">
                <ArrowUpRight className="size-3 text-ai" aria-hidden="true" /> Monthly expenses
              </p>
              <p className="mt-1 tabular text-base font-extrabold md:text-lg">₹40,000</p>
            </div>
          </div>

          {!compact && (
            <>
              <div className="grid gap-3 md:grid-cols-[1.4fr_0.8fr]">
                <div className="rounded-xl border border-border bg-background p-3">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-bold">Income vs. spending</p>
                    <span className="text-[10px] text-muted-foreground">Illustrative</span>
                  </div>
                  <div
                    data-chart-reveal
                    className="flex h-28 items-end justify-between gap-2 border-b border-border px-1"
                    role="img"
                    aria-label="Illustrative six-month chart comparing income and expenses, with income higher in each sample month"
                  >
                    {CHART_DATA.map((point, index) => (
                      <div key={point.month} className="flex h-full flex-1 items-end justify-center gap-1">
                        <span data-chart-bar className="w-2.5 rounded-t bg-primary" style={{ height: `${point.income}%`, transitionDelay: `${index * 45}ms` }} />
                        <span data-chart-bar className="w-2.5 rounded-t bg-ai/75" style={{ height: `${point.expense}%`, transitionDelay: `${index * 45 + 25}ms` }} />
                      </div>
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between text-[9px] text-muted-foreground">
                    {CHART_DATA.map((point) => <span key={point.month}>{point.month}</span>)}
                  </div>
                  <div className="mt-2 flex gap-4 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-primary" />Income</span>
                    <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-ai" />Expenses</span>
                  </div>
                </div>
                <div data-reveal className="landing-hover-card flex flex-col gap-3 rounded-xl border border-border bg-background p-3">
                  <p className="text-xs font-bold">Emergency fund goal</p>
                  <p className="tabular text-lg font-extrabold">₹1,20,000 <span className="text-[10px] font-medium text-muted-foreground">/ ₹2,00,000</span></p>
                  <div data-progress-reveal>
                    <ProgressBar value={0.65} size="sm" label="Illustrative emergency fund goal: 65 percent saved" />
                  </div>
                  <p className="text-[10px] text-muted-foreground">Illustrative goal progress</p>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div data-reveal className="landing-hover-card rounded-xl border border-border bg-background p-3">
                  <p className="mb-2 text-xs font-bold">Recent activity · sample</p>
                  <div className="flex flex-col gap-2 text-[10px]">
                    <div className="flex justify-between gap-2"><span className="truncate">Monthly salary</span><strong>+₹65,000</strong></div>
                    <div className="flex justify-between gap-2"><span className="truncate">Groceries</span><strong>−₹5,200</strong></div>
                    <div className="flex justify-between gap-2"><span className="truncate">Metro and bus pass</span><strong>−₹2,000</strong></div>
                  </div>
                </div>
                <div data-reveal className="landing-hover-card flex items-start gap-2 rounded-xl border border-ai/20 bg-ai-soft/60 p-3">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-ai-foreground" aria-hidden="true" />
                  <p className="text-[10px] leading-relaxed text-ai-foreground">
                    <strong>Learn at your pace.</strong> Explore money concepts in the Financial Education hub.
                  </p>
                </div>
              </div>
            </>
          )}
          {compact && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
              <div>
                <p className="text-[10px] font-semibold text-muted-foreground">Savings goal progress</p>
                <p className="mt-0.5 text-xs font-bold">A little progress adds up</p>
              </div>
              <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary-strong">
                <CheckCircle2 className="size-5" aria-hidden="true" />
              </span>
            </div>
          )}
          <p className="flex items-center justify-center gap-1.5 text-center text-[10px] text-muted-foreground">
            <GraduationCap className="size-3.5 text-ai" aria-hidden="true" />
            All values shown are fictional examples for demonstration.
          </p>
        </CardBody>
      </Card>
    </div>
  )
}
