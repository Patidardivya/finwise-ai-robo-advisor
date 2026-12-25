import { CircleCheck, Eye, Info } from 'lucide-react'
import type { Observation, ObservationTone } from '@/types/finance'
import { cn } from '@/utils/cn'

const TONE: Record<ObservationTone, { icon: typeof Info; className: string; label: string }> = {
  neutral: { icon: Info, className: 'bg-muted text-foreground/70', label: 'Observation' },
  positive: { icon: CircleCheck, className: 'bg-primary-soft text-primary-strong', label: 'Positive' },
  attention: { icon: Eye, className: 'bg-warning-soft text-warning', label: 'Worth a look' },
}

export function ObservationList({ observations, compact = false }: { observations: Observation[]; compact?: boolean }) {
  if (!observations.length) {
    return <p className="text-sm text-muted-foreground">Add a few transactions to see observations here.</p>
  }
  return (
    <ul className="flex flex-col gap-3">
      {observations.map((o) => {
        const tone = TONE[o.tone]
        const Icon = tone.icon
        return (
          <li key={o.id} className="flex gap-3 rounded-xl border border-border p-4">
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', tone.className)}>
              <Icon className="size-4" aria-hidden="true" />
              <span className="sr-only">{tone.label}:</span>
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-sm font-bold text-pretty">{o.title}</p>
              {!compact && <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{o.detail}</p>}
              <details className="group mt-0.5 text-xs text-muted-foreground">
                <summary className="w-fit cursor-pointer font-semibold text-primary-strong hover:underline">How this is calculated</summary>
                <p className="mt-1.5 leading-relaxed">{o.method}</p>
              </details>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
