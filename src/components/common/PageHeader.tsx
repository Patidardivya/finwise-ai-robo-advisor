import type { ReactNode } from 'react'
import { FlaskConical } from 'lucide-react'

interface PageHeaderProps {
  title: string
  description: ReactNode
  actions?: ReactNode
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex max-w-2xl flex-col gap-1.5">
        <h1 className="text-2xl font-extrabold tracking-tight text-balance md:text-3xl">{title}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty md:text-base">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Marks interfaces that run on in-memory mock data rather than a real backend. */
export function PrototypeNotice({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-dashed border-border bg-muted/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
      <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-ai" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}
