import { Compass } from 'lucide-react'
import { ButtonLink } from '@/components/common/Button'
import { Card } from '@/components/common/Card'
import { EmptyState } from '@/components/common/States'

export default function NotFoundPage() {
  return (
    <Card className="animate-rise">
      <EmptyState
        icon={<Compass />}
        title="Page not found"
        description="The page you’re looking for doesn’t exist or has moved."
        action={<ButtonLink to="/">Back to overview</ButtonLink>}
      />
    </Card>
  )
}
