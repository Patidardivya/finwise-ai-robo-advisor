import { usePreferences } from '@/hooks/PreferencesProvider'

interface TooltipEntry {
  name?: string | number
  value?: number | string | readonly (number | string)[]
  color?: string
  dataKey?: string | number
}

interface ChartTooltipProps {
  active?: boolean
  label?: string | number
  payload?: readonly TooltipEntry[]
  labels?: Record<string, string>
}

/** Shared, themed tooltip for all Recharts charts. */
export function ChartTooltip({ active, payload, label, labels }: ChartTooltipProps) {
  const { money } = usePreferences()
  if (!active || !payload?.length) return null
  return (
    <div className="min-w-40 rounded-lg border border-border bg-card px-3 py-2.5 text-sm shadow-lg">
      {label !== undefined && <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{label}</p>}
      <ul className="flex flex-col gap-1">
        {payload.map((entry) => {
          const key = String(entry.dataKey ?? entry.name)
          return (
            <li key={key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: entry.color }} aria-hidden="true" />
                {labels?.[key] ?? entry.name}
              </span>
              <span className="tabular font-mono font-semibold">{money(Number(entry.value ?? 0))}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
