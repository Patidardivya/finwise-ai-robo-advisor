import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn('flex flex-col rounded-xl border border-border bg-card text-card-foreground shadow-card', className)}
      {...props}
    />
  )
}

interface CardHeaderProps {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  className?: string
  titleId?: string
}

export function CardHeader({ title, description, action, icon, className, titleId }: CardHeaderProps) {
  return (
    <header className={cn('flex items-start justify-between gap-4 p-5 pb-0', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon}
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={titleId} className="text-base font-bold tracking-tight text-pretty">
            {title}
          </h2>
          {description && <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </header>
  )
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col p-5', className)} {...props} />
}
