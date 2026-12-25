import { BookOpenCheck } from 'lucide-react'
import { Card, CardBody } from '@/components/common/Card'
import { ProgressBar } from '@/components/common/ProgressBar'
import { formatPercent } from '@/utils/format'

interface LearningProgressCardProps {
  completed: number
  total: number
}

export function LearningProgressCard({ completed, total }: LearningProgressCardProps) {
  const ratio = total ? completed / total : 0

  return (
    <Card>
      <CardBody className="gap-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-muted-foreground">Your learning progress</p>
            <p className="tabular text-3xl font-extrabold tracking-tight">{formatPercent(ratio)}</p>
          </div>
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary-strong" aria-hidden="true">
            <BookOpenCheck className="size-5" />
          </span>
        </div>
        <ProgressBar value={ratio} label={`${completed} of ${total} lessons completed`} />
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold">{completed} completed</span>
          <span className="text-muted-foreground">{total} lessons available</span>
        </div>
      </CardBody>
    </Card>
  )
}
