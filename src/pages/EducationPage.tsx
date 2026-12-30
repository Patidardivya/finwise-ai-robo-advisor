import { USE_MOCK_API } from '@/services/apiClient'
import { Link, useParams } from 'react-router'
import { BookOpen } from 'lucide-react'
import { getEducationLesson } from '@/data/financialEducation'
import { useEducation } from '@/hooks/EducationProvider'
import { Card } from '@/components/common/Card'
import { EmptyState, ErrorState, PageSkeleton } from '@/components/common/States'
import { EducationDashboard } from '@/components/education/EducationDashboard'
import { LessonDetail } from '@/components/education/LessonDetail'
import { PrototypeNotice } from '@/components/common/PageHeader'

const DISCLAIMER =
  'FinWise AI Financial Education provides general educational information. It is not personalized financial, tax or investment advice.'

export default function EducationPage() {
  const { lessonId } = useParams()
  const { storageError, ready, retrySync } = useEducation()
  const lesson = lessonId ? getEducationLesson(lessonId) : undefined

  if (!ready) {
    return storageError ? (
      <Card>
        <ErrorState
          title="Unable to load learning progress"
          description={storageError}
          onRetry={retrySync}
        />
      </Card>
    ) : (
      <PageSkeleton label="Loading learning progress" />
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {storageError && (
        <p role="status" className="rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm leading-relaxed text-foreground">
          {storageError}
        </p>
      )}
      <PrototypeNotice>
        {USE_MOCK_API
          ? 'Demo learning progress is stored in this browser.'
          : 'Your learning progress, reading position, quiz scores and bookmarks are saved to your FinWise AI account.'}
      </PrototypeNotice>
      {lessonId ? (
        lesson ? (
          <LessonDetail key={lesson.id} lesson={lesson} />
        ) : (
          <Card>
            <EmptyState
              icon={<BookOpen />}
              title="Lesson not found"
              description="This lesson may have moved. Browse the learning hub to choose another."
              action={
                <Link to="/education" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-strong">
                  Browse lessons
                </Link>
              }
            />
          </Card>
        )
      ) : (
        <EducationDashboard />
      )}
      <p className="mx-auto max-w-4xl border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        {DISCLAIMER} Verify current banking, tax and regulatory information through official sources when relevant.
      </p>
    </div>
  )
}
