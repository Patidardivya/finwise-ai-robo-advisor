import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import type { EducationLesson } from '@/types/education'

interface LessonNavigationProps {
  previous?: EducationLesson
  next?: EducationLesson
}

export function LessonNavigation({ previous, next }: LessonNavigationProps) {
  return (
    <nav aria-label="Lesson navigation" className="grid gap-3 sm:grid-cols-2">
      {previous ? (
        <Link
          to={`/education/${previous.id}`}
          className="flex min-h-20 items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4 shrink-0 text-primary-strong" aria-hidden="true" />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold text-muted-foreground">Previous lesson</span>
            <span className="truncate text-sm font-bold">{previous.title}</span>
          </span>
        </Link>
      ) : <span aria-hidden="true" />}
      {next ? (
        <Link
          to={`/education/${next.id}`}
          className="flex min-h-20 items-center justify-end gap-3 rounded-xl border border-border bg-card p-4 text-right transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold text-muted-foreground">Next lesson</span>
            <span className="truncate text-sm font-bold">{next.title}</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-primary-strong" aria-hidden="true" />
        </Link>
      ) : (
        <Link to="/education" className="flex min-h-20 items-center justify-end gap-3 rounded-xl border border-border bg-card p-4 text-right font-bold text-primary-strong hover:bg-muted">
          Back to learning hub <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </nav>
  )
}
