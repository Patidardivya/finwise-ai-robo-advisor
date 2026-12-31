import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { ChartTooltip } from './ChartTooltip'

interface Series {
  key: string
  label: string
  color: string
}

interface TrendChartProps<T extends object> {
  data: T[]
  xKey: keyof T & string
  series: Series[]
  height?: number
  ariaLabel: string
}

export function TrendChart<T extends object>({ data, xKey, series, height = 240, ariaLabel }: TrendChartProps<T>) {
  const { money } = usePreferences()
  const uid = useId().replace(/:/g, '')
  const labels = Object.fromEntries(series.map((s) => [s.key, s.label]))

  return (
    <div style={{ height }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey={xKey as string} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            tickFormatter={(v: number) => Number.isFinite(v) ? money(Number(v.toFixed(2)), { compact: Math.abs(v) >= 1000 }) : ""}
          />
          <Tooltip cursor={{ stroke: 'var(--border)' }} content={<ChartTooltip labels={labels} />} />
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={2.25}
              fill={`url(#${uid}-${s.key})`}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
