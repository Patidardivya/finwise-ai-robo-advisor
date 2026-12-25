import { cn } from '@/utils/cn'

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-inverse text-inverse-foreground', className)}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none">
        <path d="M5 18V6h10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 12h7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M14 17l2.5-3 2 1.5L21 11" stroke="var(--primary)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="ai-gradient absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-card" />
    </span>
  )
}

export function Logo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && (
        <span className="flex flex-col leading-none">
          <span className="text-[17px] font-extrabold tracking-tight">
            FinWise <span className="ai-gradient-text">AI</span>
          </span>
          <span className="mt-1 text-[11px] font-medium text-muted-foreground">Money, understood</span>
        </span>
      )}
    </span>
  )
}
