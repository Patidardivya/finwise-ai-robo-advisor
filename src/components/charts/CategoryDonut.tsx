import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { CategoryTotal } from '@/types/finance'
import { getCategory } from '@/data/categories'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { formatPercent } from '@/utils/format'
import { cn } from '@/utils/cn'
import { sumMoney } from '@/utils/money'
import { ChartTooltip } from './ChartTooltip'

const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-5)', 'var(--chart-6)', 'var(--chart-4)']

/** Groups everything after the top five categories into a single "Everything else" slice. */
function topSlices(totals: CategoryTotal[]) {
  const top = totals.slice(0, 5).map((t) => ({ name: getCategory(t.category).label, value: t.amount, share: t.share }))
  const rest = totals.slice(5)
  if (rest.length) {
    top.push({
      name: 'Everything else',
      value: sumMoney(rest.map((t) => t.amount)),
      share: rest.reduce((s, t) => s + t.share, 0),
    })
  }
  return top
}

export function CategoryDonut({ totals }: { totals: CategoryTotal[] }) {
  const { money } = usePreferences()
  const [active, setActive] = useState<number | null>(null)
  const slices = topSlices(totals)
  const total = sumMoney(totals.map((t) => t.amount))
  const focused = active !== null ? slices[active] : null

  return (
    <div className="flex flex-col gap-5">
      <div className="relative mx-auto aspect-square w-full max-w-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={2}
              cornerRadius={4}
              stroke="none"
              onMouseEnter={(_, i) => setActive(i)}
              onMouseLeave={() => setActive(null)}
            >
              {slices.map((s, i) => (
                <Cell key={s.name} fill={COLORS[i % COLORS.length]} opacity={active === null || active === i ? 1 : 0.35} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs font-semibold text-muted-foreground">{focused ? focused.name : 'Total spent'}</span>
          <span className="tabular font-mono text-lg font-semibold">{money(focused ? focused.value : total, { decimals: false })}</span>
          {focused && <span className="text-xs text-muted-foreground">{formatPercent(focused.share)}</span>}
        </div>
      </div>
      <ul className="flex flex-col gap-1">
        {slices.map((s, i) => (
          <li key={s.name}>
            <button
              type="button"
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors',
                active === i ? 'bg-muted' : 'hover:bg-muted/60',
              )}
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true" />
              <span className="flex-1 truncate font-medium">{s.name}</span>
              <span className="text-xs text-muted-foreground">{formatPercent(s.share)}</span>
              <span className="tabular w-20 text-right font-mono text-sm font-semibold">{money(s.value, { decimals: false })}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
