import {
  ArrowLeftRight,
  BookOpen,
  FileText,
  LayoutDashboard,
  LineChart,
  PiggyBank,
  Settings,
  Sparkles,
  Target,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  ai?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/goals', label: 'Savings Goals', icon: Target },
  { to: '/portfolio', label: 'Portfolio Planner', icon: Target },
  { to: '/mentor', label: 'AI Money Mentor', icon: Sparkles, ai: true },
  { to: '/insights', label: 'Spending Insights', icon: LineChart },
  { to: '/reports', label: 'Financial Reports', icon: FileText },
  { to: '/education', label: 'Financial Education', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function titleForPath(pathname: string) {
  const match = NAV_ITEMS.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
  return match?.label ?? 'FinWise AI'
}
