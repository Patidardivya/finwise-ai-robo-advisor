/**
 * Illustrative sample data for the FinWise AI prototype.
 * Every value here is fictional and exists only to demonstrate the interface.
 */
import type { Budget, CategoryId, FinanceSnapshot, SavingsGoal, Transaction } from '@/types/finance'
import type { AppNotification, NotificationPreferences, UserProfile } from '@/types/app'

export const MOCK_MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'] as const

/** Last day covered by the sample data. */
export const MOCK_REFERENCE_DATE = '2026-12-25'

function seededRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return (state - 1) / 2147483646
  }
}

const rand = seededRandom(42)
const between = (min: number, max: number) => Math.round(min + rand() * (max - min))
const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]

const DESCRIPTIONS: Partial<Record<CategoryId, readonly string[]>> = {
  groceries: ['Neighbourhood kirana', 'Weekly groceries', 'Local vegetable market', 'Supermarket essentials'],
  dining: ['Filter coffee', 'Lunch with colleagues', 'Local tiffin café', 'Weekend meal out'],
  transport: ['Metro recharge', 'Auto-rickshaw', 'BMTC bus pass', 'Fuel top-up'],
  entertainment: ['Cinema tickets', 'Local event', 'Museum visit', 'Book café'],
  shopping: ['Clothing store', 'Home essentials', 'Bookshop', 'Electronics accessory'],
  health: ['Pharmacy', 'Clinic visit'],
}

let counter = 0
function tx(
  month: string,
  day: number,
  type: Transaction['type'],
  category: CategoryId,
  amount: number,
  description: string,
): Transaction {
  counter += 1
  const [y, m] = month.split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()
  const safeDay = Math.min(day, lastDay)
  return {
    id: `tx-${counter.toString().padStart(4, '0')}`,
    description,
    amount,
    type,
    category,
    date: `${month}-${String(safeDay).padStart(2, '0')}`,
  }
}

function buildTransactions(): Transaction[] {
  const freelance = [8500, 0, 11000, 7000, 12500, 9500]
  const list: Transaction[] = []

  MOCK_MONTHS.forEach((month, index) => {
    list.push(tx(month, 1, 'income', 'salary', 65000, 'Monthly salary — Namma Design Studio'))
    if (freelance[index] > 0) {
      list.push(tx(month, 15, 'income', 'freelance', freelance[index], 'Freelance design project'))
    }
    if (index === 5) list.push(tx(month, 20, 'income', 'gifts', 2500, 'Family festival gift'))

    list.push(tx(month, 2, 'expense', 'housing', 18000, 'Monthly rent'))
    list.push(tx(month, 8, 'expense', 'utilities', between(1200, 2200), 'Electricity and water'))
    list.push(tx(month, 12, 'expense', 'utilities', 800, 'Home internet'))
    list.push(tx(month, 14, 'expense', 'utilities', 600, 'Mobile plan'))

    ;[4, 11, 18, 24].forEach((day) =>
      list.push(tx(month, day, 'expense', 'groceries', between(800, 1800), pick(DESCRIPTIONS.groceries!))),
    )

    const diningCount = 3 + Math.floor(rand() * 3) + (index === 5 ? 2 : 0)
    for (let i = 0; i < diningCount; i++) {
      list.push(tx(month, 3 + Math.floor(rand() * 22), 'expense', 'dining', between(250, 1200), pick(DESCRIPTIONS.dining!)))
    }

    list.push(tx(month, 3, 'expense', 'transport', 2000, 'Monthly metro and bus pass'))
    for (let i = 0; i < 2; i++) {
      list.push(tx(month, 6 + Math.floor(rand() * 18), 'expense', 'transport', between(250, 800), pick(DESCRIPTIONS.transport!)))
    }

    list.push(tx(month, 5, 'expense', 'health', 1000, 'Fitness membership'))
    if (rand() > 0.5) list.push(tx(month, 19, 'expense', 'health', between(400, 1500), pick(DESCRIPTIONS.health!)))

    list.push(tx(month, 10, 'expense', 'entertainment', 300, 'Streaming subscription'))
    const funCount = 1 + Math.floor(rand() * 2)
    for (let i = 0; i < funCount; i++) {
      list.push(
        tx(month, 9 + Math.floor(rand() * 16), 'expense', 'entertainment', between(500, 1800), pick(DESCRIPTIONS.entertainment!)),
      )
    }

    const shoppingCount = index === 4 ? 3 : 1 + Math.floor(rand() * 2)
    for (let i = 0; i < shoppingCount; i++) {
      list.push(tx(month, 7 + Math.floor(rand() * 18), 'expense', 'shopping', between(800, 4000), pick(DESCRIPTIONS.shopping!)))
    }

    list.push(tx(month, 20, 'expense', 'education', 1200, 'Online course subscription'))
  })

  return list.sort((a, b) => b.date.localeCompare(a.date))
}

const BUDGETS: Budget[] = [
  { id: 'bd-housing', category: 'housing', limit: 20000 },
  { id: 'bd-groceries', category: 'groceries', limit: 7500 },
  { id: 'bd-dining', category: 'dining', limit: 5000 },
  { id: 'bd-transport', category: 'transport', limit: 4500 },
  { id: 'bd-utilities', category: 'utilities', limit: 5000 },
  { id: 'bd-entertainment', category: 'entertainment', limit: 3500 },
  { id: 'bd-shopping', category: 'shopping', limit: 5000 },
  { id: 'bd-health', category: 'health', limit: 2500 },
]

const GOALS: SavingsGoal[] = [
  {
    id: 'goal-emergency',
    name: 'Emergency fund',
    targetAmount: 200000,
    savedAmount: 120000,
    targetDate: '2027-09-30',
    createdAt: '2026-03-01',
    contributions: [
      { id: 'c-1', amount: 10000, date: '2026-12-02' },
      { id: 'c-2', amount: 10000, date: '2026-11-02' },
      { id: 'c-3', amount: 10000, date: '2026-10-02' },
    ],
  },
  {
    id: 'goal-goa',
    name: 'Goa holiday',
    targetAmount: 60000,
    savedAmount: 33000,
    targetDate: '2027-06-15',
    createdAt: '2026-07-10',
    contributions: [
      { id: 'c-4', amount: 5000, date: '2026-12-05' },
      { id: 'c-5', amount: 5000, date: '2026-11-05' },
    ],
  },
  {
    id: 'goal-laptop',
    name: 'New work laptop',
    targetAmount: 90000,
    savedAmount: 81000,
    targetDate: '2027-02-28',
    createdAt: '2026-06-01',
    contributions: [
      { id: 'c-6', amount: 5000, date: '2026-12-10' },
      { id: 'c-7', amount: 5000, date: '2026-11-10' },
    ],
  },
  {
    id: 'goal-cert',
    name: 'UX certification',
    targetAmount: 30000,
    savedAmount: 8000,
    targetDate: '2027-12-01',
    createdAt: '2026-11-15',
    contributions: [{ id: 'c-8', amount: 4000, date: '2026-11-15' }],
  },
]

export function createMockSnapshot(): FinanceSnapshot {
  counter = 0
  return {
    transactions: buildTransactions(),
    budgets: BUDGETS.map((b) => ({ ...b })),
    goals: GOALS.map((g) => ({ ...g, contributions: g.contributions.map((c) => ({ ...c })) })),
  }
}

export const MOCK_PROFILE: UserProfile = {
  name: 'Ananya Rao',
  email: 'ananya.demo@example.in',
  location: 'Bengaluru, India',
}

export const MOCK_NOTIFICATION_PREFS: NotificationPreferences = {
  budgetAlerts: true,
  goalReminders: true,
  weeklySummary: false,
  mentorTips: true,
}

export const MOCK_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n-1',
    title: 'Dining budget at 90%',
    body: 'You have used most of your December dining budget. Review it anytime on the Budgets page.',
    time: '2h ago',
    read: false,
  },
  {
    id: 'n-2',
    title: 'Laptop goal almost there',
    body: 'Your “New work laptop” goal is 90% funded.',
    time: 'Yesterday',
    read: false,
  },
  {
    id: 'n-3',
    title: 'New mentor topic',
    body: 'Learn how an emergency fund works in the AI Money Mentor.',
    time: '3 days ago',
    read: true,
  },
]
