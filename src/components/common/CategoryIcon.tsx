import {
  BookOpen,
  Briefcase,
  Bus,
  Clapperboard,
  Gift,
  HeartPulse,
  Home,
  Lightbulb,
  MoreHorizontal,
  ShoppingBag,
  ShoppingBasket,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { CategoryId, TransactionType } from '@/types/finance'
import { cn } from '@/utils/cn'

const ICONS: Record<CategoryId, LucideIcon> = {
  salary: Wallet,
  freelance: Briefcase,
  gifts: Gift,
  housing: Home,
  groceries: ShoppingBasket,
  dining: UtensilsCrossed,
  transport: Bus,
  utilities: Lightbulb,
  health: HeartPulse,
  entertainment: Clapperboard,
  shopping: ShoppingBag,
  education: BookOpen,
  other: MoreHorizontal,
}

interface CategoryIconProps {
  category: CategoryId
  type?: TransactionType
  size?: 'sm' | 'md'
  className?: string
}

export function CategoryIcon({ category, type = 'expense', size = 'md', className }: CategoryIconProps) {
  const Icon = ICONS[category] ?? MoreHorizontal
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl',
        size === 'sm' ? 'size-8 [&_svg]:size-4' : 'size-10 [&_svg]:size-[18px]',
        type === 'income' ? 'bg-primary-soft text-primary-strong' : 'bg-muted text-foreground/80',
        className,
      )}
    >
      <Icon />
    </span>
  )
}
