import { useCallback, useEffect, useRef } from 'react'
import { ArrowLeft, Bookmark, BookmarkCheck, CheckCircle2, Clock3 } from 'lucide-react'
import { Link } from 'react-router'
import { EDUCATION_LESSONS, getEducationCategory } from '@/data/financialEducation'
import type { EducationLesson } from '@/types/education'
import { useEducation } from '@/hooks/EducationProvider'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Card, CardBody, CardHeader } from '@/components/common/Card'
import { ProgressBar } from '@/components/common/ProgressBar'
import { QuizComponent } from './QuizComponent'
import { LessonNavigation } from './LessonNavigation'

export function LessonDetail({ lesson }: { lesson: EducationLesson }) {
  const articleRef = useRef<HTMLElement>(null)
  const lastReportedProgress = useRef(0)
  const {
    completedLessonIds,
    readingProgress,
    bookmarkedLessonIds,
    quizScores,
    completeLesson,
    setReadingProgress,
    toggleBookmark,
    saveQuizScore,
  } = useEducation()
  const isComplete = completedLessonIds.includes(lesson.id)
  const isBookmarked = bookmarkedLessonIds.includes(lesson.id)
  const percentRead = readingProgress[lesson.id] ?? 0
  const currentIndex = EDUCATION_LESSONS.findIndex((item) => item.id === lesson.id)
  const category = getEducationCategory(lesson.categoryId)

  const updateReadingProgress = useCallback(() => {
    const article = articleRef.current
    if (!article) return
    const top = window.scrollY + article.getBoundingClientRect().top
    const start = Math.max(0, top - window.innerHeight * 0.25)
    const end = Math.max(start + 1, top + article.offsetHeight - window.innerHeight * 0.65)
    const percent = Math.min(100, Math.max(0, Math.round(((window.scrollY - start) / (end - start)) * 100)))
    if (percent >= lastReportedProgress.current + 5 || percent === 100) {
      lastReportedProgress.current = percent
      setReadingProgress(lesson.id, Math.max(percentRead, percent))
    }
  }, [lesson.id, percentRead, setReadingProgress])

  useEffect(() => {
    lastReportedProgress.current = percentRead
    window.addEventListener('scroll', updateReadingProgress, { passive: true })
    updateReadingProgress()
    return () => window.removeEventListener('scroll', updateReadingProgress)
  }, [updateReadingProgress, percentRead])

  function markComplete() {
    completeLesson(lesson.id)
    setReadingProgress(lesson.id, 100)
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 animate-rise">
      <Link to="/education" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-primary-strong hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Financial Education
      </Link>

      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">{category.title}</Badge>
          <Badge>{lesson.difficulty}</Badge>
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock3 className="size-4" aria-hidden="true" />
            {lesson.readingMinutes} min read
          </span>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-balance md:text-3xl">{lesson.title}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground text-pretty md:text-base">{lesson.introduction}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            aria-pressed={isBookmarked}
            onClick={() => toggleBookmark(lesson.id)}
          >
            {isBookmarked ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
            {isBookmarked ? 'Saved' : 'Save lesson'}
          </Button>
        </div>
        {percentRead > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Reading progress</span>
              <span>{percentRead}%</span>
            </div>
            <ProgressBar value={percentRead / 100} size="sm" label={`${lesson.title}: ${percentRead}% read`} />
          </div>
        )}
      </header>

      <Card>
        <CardHeader title="What you will learn" />
        <CardBody className="pt-3">
          <ul className="flex flex-col gap-2">
            {lesson.objectives.map((objective) => (
              <li key={objective} className="flex items-start gap-2 text-sm leading-relaxed">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary-strong" aria-hidden="true" />
                {objective}
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>

      <article ref={articleRef} className="flex flex-col gap-7">
        {lesson.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-2">
            <h2 className="text-xl font-extrabold tracking-tight">{section.heading}</h2>
            <p className="text-base leading-7 text-foreground/85">{section.body}</p>
          </section>
        ))}
        <section aria-labelledby="lesson-example">
          <Card className="border-primary/20 bg-primary-soft/40">
            <CardBody className="gap-2">
              <h2 id="lesson-example" className="text-base font-extrabold">Practical example</h2>
              <p className="text-sm leading-relaxed text-foreground/85">{lesson.practicalExample}</p>
            </CardBody>
          </Card>
        </section>
        <section aria-labelledby="lesson-takeaways">
          <Card>
            <CardHeader title="Key takeaways" titleId="lesson-takeaways" />
            <CardBody className="pt-3">
              <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-primary">
                {lesson.takeaways.map((takeaway) => (
                  <li key={takeaway} className="pl-1 text-sm leading-relaxed">{takeaway}</li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </section>
      </article>

      <QuizComponent
        key={lesson.id}
        lessonId={lesson.id}
        questions={lesson.quiz}
        previousScore={quizScores[lesson.id]}
        onSaveScore={(score, total) => saveQuizScore(lesson.id, score, total)}
      />

      <Card className={isComplete ? 'border-primary/30 bg-primary-soft/30' : undefined}>
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold">{isComplete ? 'Lesson completed' : 'Finished reading?'}</p>
            <p className="text-sm text-muted-foreground">
              {isComplete ? 'Your progress is stored in this browser only.' : 'Mark this lesson complete to update your learning progress.'}
            </p>
          </div>
          <Button onClick={markComplete} disabled={isComplete}>
            {isComplete ? <CheckCircle2 aria-hidden="true" /> : null}
            {isComplete ? 'Completed' : 'Mark as completed'}
          </Button>
        </CardBody>
      </Card>

      <LessonNavigation
        previous={currentIndex > 0 ? EDUCATION_LESSONS[currentIndex - 1] : undefined}
        next={currentIndex >= 0 && currentIndex < EDUCATION_LESSONS.length - 1 ? EDUCATION_LESSONS[currentIndex + 1] : undefined}
      />
    </div>
  )
}
