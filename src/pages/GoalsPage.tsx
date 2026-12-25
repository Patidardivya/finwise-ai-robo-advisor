import { useState } from 'react'
import { Plus, Target } from 'lucide-react'
import type { SavingsGoal } from '@/types/finance'
import { useFinance } from '@/hooks/FinanceProvider'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { DataGate } from '@/components/common/DataGate'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/common/Card'
import { Button } from '@/components/common/Button'
import { EmptyState } from '@/components/common/States'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useToast } from '@/components/common/Toast'
import { GoalCard } from '@/components/goals/GoalCard'
import { ContributionModal, GoalFormModal } from '@/components/goals/GoalModals'
import { formatPercent } from '@/utils/format'
import { sumMoney } from '@/utils/money'

export default function GoalsPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<SavingsGoal | null>(null)
  const openNew = () => {
    setEditing(null)
    setFormOpen(true)
  }

  return (
    <div className="flex flex-col gap-6 animate-rise">
      <PageHeader
        title="Savings Goals"
        description="Track what you’re saving for and see the monthly amount that keeps you on schedule."
        actions={
          <Button onClick={openNew}>
            <Plus aria-hidden="true" />
            New goal
          </Button>
        }
      />
      <DataGate>
        <GoalsBody
          onAdd={openNew}
          onEdit={(g) => {
            setEditing(g)
            setFormOpen(true)
          }}
        />
      </DataGate>
      <GoalFormModal open={formOpen} goal={editing} onClose={() => setFormOpen(false)} />
    </div>
  )
}

function GoalsBody({ onAdd, onEdit }: { onAdd: () => void; onEdit: (g: SavingsGoal) => void }) {
  const { goals, deleteGoal } = useFinance()
  const { money } = usePreferences()
  const { notify } = useToast()
  const [contributing, setContributing] = useState<SavingsGoal | null>(null)
  const [deleting, setDeleting] = useState<SavingsGoal | null>(null)

  if (!goals.length) {
    return (
      <Card>
        <EmptyState
          icon={<Target />}
          title="No savings goals yet"
          description="Create a goal — like an emergency fund or a trip — and track progress toward it."
          action={<Button onClick={onAdd}>Create a goal</Button>}
        />
      </Card>
    )
  }

  const saved = sumMoney(goals.map((g) => g.savedAmount))
  const target = sumMoney(goals.map((g) => g.targetAmount))

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Across {goals.length} goals you’ve saved{' '}
        <strong className="tabular font-mono text-foreground">{money(saved, { decimals: false })}</strong> of{' '}
        <strong className="tabular font-mono text-foreground">{money(target, { decimals: false })}</strong> ({formatPercent(target ? saved / target : 0)}).
      </p>
      <section aria-label="Savings goals" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {goals.map((g) => (
          <GoalCard key={g.id} goal={g} onContribute={() => setContributing(g)} onEdit={() => onEdit(g)} onDelete={() => setDeleting(g)} />
        ))}
      </section>

      <ContributionModal open={Boolean(contributing)} goal={contributing} onClose={() => setContributing(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this goal?"
        description={deleting ? `“${deleting.name}” and its contribution history will be removed.` : ''}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await deleteGoal(deleting.id)
          notify('Goal deleted')
          setDeleting(null)
        }}
      />
    </>
  )
}
