import { useMemo, useState } from 'react'
import { ArrowRight, Bookmark, BookOpen, CheckCircle2, GraduationCap, Search, SearchX } from 'lucide-react'
import { Link } from 'react-router'
import { EDUCATION_CATEGORIES, EDUCATION_LESSONS, getEducationCategory } from '@/data/financialEducation'
import type { EducationCategoryId, LessonDifficulty } from '@/types/education'
import { useEducation } from '@/hooks/EducationProvider'
import { Button } from '@/components/common/Button'
import { Card, CardBody } from '@/components/common/Card'
import { EmptyState } from '@/components/common/States'
import { Input, Select } from '@/components/common/FormField'
import { EducationCategoryCard } from './EducationCategoryCard'
import { LearningProgressCard } from './LearningProgressCard'
import { LessonCard } from './LessonCard'

export function EducationDashboard() {
  const [query, setQuery] = useState('')
  const [difficulty, setDifficulty] = useState<LessonDifficulty | 'all'>('all')
  const [categoryFilter, setCategoryFilter] = useState<EducationCategoryId | null>(null)
  const {
    completedLessonIds,
    completedAt,
    readingProgress,
    bookmarkedLessonIds,
    toggleBookmark,
  } = useEducation()

  const completed = useMemo(() => new Set(completedLessonIds), [completedLessonIds])
  const completedCount = EDUCATION_LESSONS.filter((lesson) => completed.has(lesson.id)).length
  const continueLesson =
    EDUCATION_LESSONS.find((lesson) => !completed.has(lesson.id) && (readingProgress[lesson.id] ?? 0) > 0) ??
    EDUCATION_LESSONS.find((lesson) => !completed.has(lesson.id)) ??
    EDUCATION_LESSONS[0]

  const filteredLessons = useMemo(() => {
    const search = query.trim().toLocaleLowerCase()
    return EDUCATION_LESSONS.filter((lesson) => {
      const category = getEducationCategory(lesson.categoryId)
      return (
        (!categoryFilter || lesson.categoryId === categoryFilter) &&
        (difficulty === 'all' || lesson.difficulty === difficulty) &&
        (!search ||
          lesson.title.toLocaleLowerCase().includes(search) ||
          lesson.introduction.toLocaleLowerCase().includes(search) ||
          category.title.toLocaleLowerCase().includes(search))
      )
    })
  }, [query, difficulty, categoryFilter])

  const recommendations = EDUCATION_LESSONS.filter(
    (lesson) => lesson.difficulty === 'Beginner' && !completed.has(lesson.id),
  ).slice(0, 3)

  const recentlyCompleted = Object.entries(completedAt)
    .sort((a, b) => b[1].localeCompare(a[1]))
    .map(([id]) => EDUCATION_LESSONS.find((lesson) => lesson.id === id))
    .filter((lesson): lesson is (typeof EDUCATION_LESSONS)[number] => Boolean(lesson))
    .slice(0, 3)

  const bookmarkedLessons = EDUCATION_LESSONS.filter((lesson) => bookmarkedLessonIds.includes(lesson.id))

  function toggleCategory(categoryId: EducationCategoryId) {
    setCategoryFilter((current) => (current === categoryId ? null : categoryId))
  }

  return (
    <div className="flex flex-col gap-7 animate-rise">
      <header className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-sm font-bold text-primary-strong">
          <GraduationCap className="size-4" aria-hidden="true" />
          Financial Education
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-balance md:text-3xl">Build Your Financial Knowledge</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground text-pretty md:text-base">
          Learn everyday money concepts through short, practical lessons made for real life in India. Learn at your own pace and revisit anything you want.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <Card className="overflow-hidden border-ai/20 bg-gradient-to-br from-card via-card to-ai-soft/70">
          <CardBody className="flex h-full flex-col justify-between gap-6 p-6 md:p-7">
            <div className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ai-soft text-ai-foreground" aria-hidden="true">
                <BookOpen className="size-5" />
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-bold text-ai-foreground">
                  {readingProgress[continueLesson.id] ? 'Pick up where you left off' : 'Your next step'}
                </p>
                <h2 className="text-xl font-extrabold tracking-tight">{continueLesson.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {getEducationCategory(continueLesson.categoryId).title} · {continueLesson.readingMinutes} min · {continueLesson.difficulty}
                </p>
              </div>
            </div>
            {(readingProgress[continueLesson.id] ?? 0) > 0 && !completed.has(continueLesson.id) && (
              <div className="flex flex-col gap-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Reading progress</span>
                  <span>{readingProgress[continueLesson.id]}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-ai" style={{ width: `${readingProgress[continueLesson.id]}%` }} />
                </div>
              </div>
            )}
            <Link
              to={`/education/${continueLesson.id}`}
              className="inline-flex w-fit items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-ring"
            >
              {completedCount === EDUCATION_LESSONS.length ? 'Review a lesson' : 'Continue learning'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </CardBody>
        </Card>
        <LearningProgressCard completed={completedCount} total={EDUCATION_LESSONS.length} />
      </div>

      <section aria-labelledby="education-categories">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="education-categories" className="text-lg font-extrabold tracking-tight">Explore learning categories</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose a topic to focus the lesson list below.</p>
          </div>
          {categoryFilter && (
            <Button variant="ghost" size="sm" onClick={() => setCategoryFilter(null)}>
              Show all categories
            </Button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {EDUCATION_CATEGORIES.map((category) => {
            const lessons = EDUCATION_LESSONS.filter((lesson) => lesson.categoryId === category.id)
            const finished = lessons.filter((lesson) => completed.has(lesson.id)).length
            return (
              <EducationCategoryCard
                key={category.id}
                category={category}
                lessonCount={lessons.length}
                completedCount={finished}
                selected={categoryFilter === category.id}
                onSelect={() => toggleCategory(category.id)}
              />
            )
          })}
        </div>
      </section>

      <section aria-labelledby="education-recommended" className="flex flex-col gap-4">
        <div>
          <h2 id="education-recommended" className="text-lg font-extrabold tracking-tight">Recommended for beginners</h2>
          <p className="mt-1 text-sm text-muted-foreground">Start with useful building blocks and move through the library at your own pace.</p>
        </div>
        {recommendations.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recommendations.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                completed={completed.has(lesson.id)}
                bookmarked={bookmarkedLessonIds.includes(lesson.id)}
                readingProgress={readingProgress[lesson.id] ?? 0}
                onToggleBookmark={() => toggleBookmark(lesson.id)}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
            You have completed all beginner lessons. Browse another category to keep learning.
          </p>
        )}
      </section>

      <section aria-labelledby="education-library" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="education-library" className="text-lg font-extrabold tracking-tight">Browse all lessons</h2>
            <p className="mt-1 text-sm text-muted-foreground">Search topics or narrow the list by category and difficulty.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3 lg:w-[min(100%,46rem)]">
            <label className="relative sm:col-span-3 lg:col-span-1">
              <span className="sr-only">Search lessons</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search lessons"
                className="pl-9"
              />
            </label>
            <label>
              <span className="sr-only">Filter by category</span>
              <Select
                value={categoryFilter ?? 'all'}
                onChange={(event) => setCategoryFilter(event.target.value === 'all' ? null : event.target.value as EducationCategoryId)}
              >
                <option value="all">All categories</option>
                {EDUCATION_CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.title}</option>)}
              </Select>
            </label>
            <label>
              <span className="sr-only">Filter by difficulty</span>
              <Select value={difficulty} onChange={(event) => setDifficulty(event.target.value as LessonDifficulty | 'all')}>
                <option value="all">All levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </Select>
            </label>
          </div>
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing <strong className="text-foreground">{filteredLessons.length}</strong> of {EDUCATION_LESSONS.length} lessons
        </p>
        {filteredLessons.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredLessons.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                completed={completed.has(lesson.id)}
                bookmarked={bookmarkedLessonIds.includes(lesson.id)}
                readingProgress={readingProgress[lesson.id] ?? 0}
                onToggleBookmark={() => toggleBookmark(lesson.id)}
              />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={<SearchX />}
              title="No lessons found"
              description="Try a different search or remove one of the filters."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery('')
                    setDifficulty('all')
                    setCategoryFilter(null)
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          </Card>
        )}
      </section>

      <section aria-labelledby="education-bookmarks" className="flex flex-col gap-4">
        <div>
          <h2 id="education-bookmarks" className="text-lg font-extrabold tracking-tight">Saved lessons</h2>
          <p className="mt-1 text-sm text-muted-foreground">Bookmark lessons to return to them later.</p>
        </div>
        {bookmarkedLessons.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {bookmarkedLessons.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                completed={completed.has(lesson.id)}
                bookmarked
                readingProgress={readingProgress[lesson.id] ?? 0}
                onToggleBookmark={() => toggleBookmark(lesson.id)}
              />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={<Bookmark />}
              title="No saved lessons yet"
              description="Use the bookmark button on a lesson to add it to this list."
            />
          </Card>
        )}
      </section>

      <section aria-labelledby="education-recent" className="flex flex-col gap-4">
        <div>
          <h2 id="education-recent" className="text-lg font-extrabold tracking-tight">Recently completed</h2>
          <p className="mt-1 text-sm text-muted-foreground">A quick way to revisit what you have learned.</p>
        </div>
        {recentlyCompleted.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recentlyCompleted.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                completed
                bookmarked={bookmarkedLessonIds.includes(lesson.id)}
                readingProgress={100}
                onToggleBookmark={() => toggleBookmark(lesson.id)}
              />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={<CheckCircle2 />}
              title="Your completed lessons will appear here"
              description="Finish a lesson and it will be added to your learning history."
            />
          </Card>
        )}
      </section>
    </div>
  )
}
