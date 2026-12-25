import { ArrowUpRight, Bookmark, BookmarkCheck, CheckCircle2, Clock3 } from 'lucide-react'
import { Link } from 'react-router'
import type { EducationLesson } from '@/types/education'
import { getEducationCategory } from '@/data/financialEducation'
import { Card } from '@/components/common/Card'
import { ProgressBar } from '@/components/common/ProgressBar'
import { cn } from '@/utils/cn'

interface LessonCardProps {
  lesson: EducationLesson
  completed: boolean
  bookmarked: boolean
  readingProgress: number
  onToggleBookmark: () => void
}

export function LessonCard({ lesson, completed, bookmarked, readingProgress, onToggleBookmark }: LessonCardProps) {
  const category = getEducationCategory(lesson.categoryId)

  return (
    <Card className="gap-3 p-4">
      <div className="flex items-start gap-2">
        <Link
          to={`/education/${lesson.id}`}
          className="group flex min-w-0 flex-1 flex-col gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="text-xs font-semibold text-primary-strong">{category.title}</span>
          <span className="flex items-center gap-1.5 font-bold leading-snug">
            <span>{lesson.title}</span>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
          </span>
        </Link>
        <button
          type="button"
          onClick={onToggleBookmark}
          aria-pressed={bookmarked}
          aria-label={`${bookmarked ? 'Remove bookmark for' : 'Bookmark'} ${lesson.title}`}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-ring"
        >
          {bookmarked ? <BookmarkCheck className="size-4" aria-hidden="true" /> : <Bookmark className="size-4" aria-hidden="true" />}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>{lesson.difficulty}</span>
        <span className="flex items-center gap-1">
          <Clock3 className="size-3.5" aria-hidden="true" />
          {lesson.readingMinutes} min
        </span>
        {completed && (
          <span className="flex items-center gap-1 font-semibold text-primary-strong">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Completed
          </span>
        )}
      </div>
      {!completed && readingProgress > 0 && (
        <div className="flex items-center gap-2">
          <ProgressBar value={readingProgress / 100} size="sm" label={`${lesson.title}: ${readingProgress}% read`} />
          <span className={cn('shrink-0 text-xs tabular text-muted-foreground')}>{readingProgress}% read</span>
        </div>
      )}
    </Card>
  )
}
