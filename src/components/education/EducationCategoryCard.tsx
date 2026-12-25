import { BookOpen, GraduationCap, Landmark, PiggyBank, ShieldCheck, TrendingUp, Wallet, type LucideIcon } from 'lucide-react'
import type { EducationCategory } from '@/types/education'
import { cn } from '@/utils/cn'
import { ProgressBar } from '@/components/common/ProgressBar'

const CATEGORY_ICONS: Record<EducationCategory['id'], LucideIcon> = {
  fundamentals: Wallet,
  'saving-planning': PiggyBank,
  'banking-credit': Landmark,
  'investment-fundamentals': TrendingUp,
  'financial-safety': ShieldCheck,
  'tax-awareness': GraduationCap,
}

const CATEGORY_COLORS: Record<EducationCategory['id'], string> = {
  fundamentals: 'bg-primary-soft text-primary-strong',
  'saving-planning': 'bg-ai-soft text-ai-foreground',
  'banking-credit': 'bg-muted text-foreground',
  'investment-fundamentals': 'bg-primary-soft text-primary-strong',
  'financial-safety': 'bg-warning-soft text-warning',
  'tax-awareness': 'bg-ai-soft text-ai-foreground',
}

interface EducationCategoryCardProps {
  category: EducationCategory
  lessonCount: number
  completedCount: number
  selected: boolean
  onSelect: () => void
}

export function EducationCategoryCard({
  category,
  lessonCount,
  completedCount,
  selected,
  onSelect,
}: EducationCategoryCardProps) {
  const Icon = CATEGORY_ICONS[category.id] ?? BookOpen
  const progress = lessonCount ? completedCount / lessonCount : 0

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'flex h-full flex-col gap-3 rounded-xl border bg-card p-4 text-left shadow-card transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-ring',
        selected ? 'border-primary ring-2 ring-primary/15' : 'border-border',
      )}
    >
      <span className={`flex size-10 items-center justify-center rounded-xl ${CATEGORY_COLORS[category.id]}`} aria-hidden="true">
        <Icon className="size-5" />
      </span>
      <span className="flex flex-col gap-1">
        <span className="font-bold leading-snug">{category.title}</span>
        <span className="text-sm leading-relaxed text-muted-foreground">{category.description}</span>
      </span>
      <span className="mt-auto flex flex-col gap-2 pt-1">
        <span className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span>{lessonCount} lessons</span>
          <span>{completedCount} completed</span>
        </span>
        <ProgressBar value={progress} size="sm" label={`${category.title}: ${completedCount} of ${lessonCount} lessons completed`} />
      </span>
    </button>
  )
}
