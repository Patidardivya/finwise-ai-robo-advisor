import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthSummary } from '@/types/finance'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { ChartTooltip } from './ChartTooltip'

const LABELS = { income: 'Income', expenses: 'Expenses' }

export function IncomeExpenseChart({ data, height = 280 }: { data: MonthSummary[]; height?: number }) {
  const { money } = usePreferences()
  return (
    <div style={{ height }} role="img" aria-label="Bar chart comparing monthly income and expenses">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            tickFormatter={(v: number) => Number.isFinite(v) ? money(Number(v.toFixed(2)), { compact: Math.abs(v) >= 1000 }) : ""}
          />
          <Tooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltip labels={LABELS} />} />
          <Legend
            iconType="circle"
            iconSize={8}
            formatter={(value: string) => (
              <span className="text-xs font-semibold text-muted-foreground">{LABELS[value as keyof typeof LABELS]}</span>
            )}
          />
          <Bar dataKey="income" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expenses" fill="var(--chart-2)" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
