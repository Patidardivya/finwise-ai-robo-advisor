import { cn } from '@/utils/cn'

type Tone = 'primary' | 'warning' | 'destructive' | 'ai' | 'muted'

const tones: Record<Tone, string> = {
  primary: 'bg-primary',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
  ai: 'ai-gradient',
  muted: 'bg-muted-foreground/50',
}

interface ProgressBarProps {
  value: number
  max?: number
  tone?: Tone
  label: string
  className?: string
  size?: 'sm' | 'md'
}

export function ProgressBar({ value, max = 1, tone = 'primary', label, className, size = 'md' }: ProgressBarProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      className={cn('w-full overflow-hidden rounded-full bg-muted', size === 'sm' ? 'h-1.5' : 'h-2.5', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500 ease-out', tones[tone])}
        style={{ width: `${ratio * 100}%` }}
      />
    </div>
  )
}
