import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { ChartTooltip } from './ChartTooltip'

interface WeekdayDatum {
  day: string
  average: number | null
  recordedDays: number
  isWeekend: boolean
}

export function WeekdayChart({ data, height = 240 }: { data: WeekdayDatum[]; height?: number }) {
  const { money } = usePreferences()
  return (
    <div role="img" aria-label={`Average spending per recorded expense day. ${data.map((d) => `${d.day}: ${d.average === null ? "No records" : money(d.average)} (${d.recordedDays} recorded expense days)`).join(', ')}`}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            tickFormatter={(v: number) => Number.isFinite(v) ? money(Number(v.toFixed(2)), { compact: Math.abs(v) >= 1000 }) : ""}
          />
          <Tooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltip labels={{ average: 'Average per recorded expense day' }} />} />
          <Bar dataKey="average" radius={[6, 6, 0, 0]} maxBarSize={40}>
            {data.map((d) => (
              <Cell key={d.day} fill={d.isWeekend ? 'var(--chart-2)' : 'var(--chart-1)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
