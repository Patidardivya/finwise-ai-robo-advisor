import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { LearningProgress } from '@/types/education'

const STORAGE_KEY = 'finwise-education-progress-v1'

const EMPTY_PROGRESS: LearningProgress = {
  completedLessonIds: [],
  completedAt: {},
  readingProgress: {},
  bookmarkedLessonIds: [],
  quizScores: {},
}

interface StoredProgress {
  progress: LearningProgress
  error: string | null
}

interface EducationContextValue extends LearningProgress {
  storageError: string | null
  completeLesson: (lessonId: string) => void
  setReadingProgress: (lessonId: string, percent: number) => void
  toggleBookmark: (lessonId: string) => void
  saveQuizScore: (lessonId: string, score: number, total: number) => void
}

const EducationContext = createContext<EducationContextValue | null>(null)

function isLearningProgress(value: unknown): value is LearningProgress {
  if (!value || typeof value !== 'object') return false
  const progress = value as Partial<LearningProgress>
  const completedAt = progress.completedAt
  const readingProgress = progress.readingProgress
  const quizScores = progress.quizScores
  return (
    Array.isArray(progress.completedLessonIds) &&
    progress.completedLessonIds.every((id) => typeof id === 'string') &&
    !!completedAt &&
    typeof completedAt === 'object' &&
    Object.values(completedAt).every((date) => typeof date === 'string') &&
    !!readingProgress &&
    typeof readingProgress === 'object' &&
    Object.values(readingProgress).every((percent) => typeof percent === 'number' && Number.isFinite(percent) && percent >= 0 && percent <= 100) &&
    Array.isArray(progress.bookmarkedLessonIds) &&
    progress.bookmarkedLessonIds.every((id) => typeof id === 'string') &&
    !!quizScores &&
    typeof quizScores === 'object' &&
    Object.values(quizScores).every(
      (score) =>
        !!score &&
        typeof score === 'object' &&
        typeof score.score === 'number' &&
        Number.isFinite(score.score) &&
        typeof score.total === 'number' &&
        Number.isFinite(score.total) &&
        score.score >= 0 &&
        score.total >= score.score &&
        typeof score.completedAt === 'string',
    )
  )
}

function loadStoredProgress(): StoredProgress {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return { progress: EMPTY_PROGRESS, error: null }
    const parsed: unknown = JSON.parse(stored)
    if (!isLearningProgress(parsed)) {
      return { progress: EMPTY_PROGRESS, error: 'Saved learning progress could not be read. New progress will be stored in this browser.' }
    }
    return { progress: parsed, error: null }
  } catch {
    return { progress: EMPTY_PROGRESS, error: 'Browser storage is unavailable. Learning progress may not persist after you close this page.' }
  }
}

export function EducationProvider({ children }: { children: ReactNode }) {
  const [stored] = useState(loadStoredProgress)
  const [progress, setProgress] = useState(stored.progress)
  const [storageError, setStorageError] = useState<string | null>(stored.error)
  const [shouldPersist, setShouldPersist] = useState(false)

  useEffect(() => {
    if (!shouldPersist) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
      setStorageError(null)
    } catch {
      setStorageError('Browser storage is unavailable. Learning progress may not persist after you close this page.')
    }
  }, [progress, shouldPersist])

  const completeLesson = useCallback((lessonId: string) => {
    setProgress((current) => {
      if (current.completedLessonIds.includes(lessonId)) return current
      return {
        ...current,
        completedLessonIds: [...current.completedLessonIds, lessonId],
        completedAt: { ...current.completedAt, [lessonId]: new Date().toISOString() },
      }
    })
    setShouldPersist(true)
  }, [])

  const setReadingProgress = useCallback((lessonId: string, percent: number) => {
    const safePercent = Math.min(100, Math.max(0, Math.round(percent)))
    setProgress((current) =>
      current.readingProgress[lessonId] === safePercent
        ? current
        : { ...current, readingProgress: { ...current.readingProgress, [lessonId]: safePercent } },
    )
    setShouldPersist(true)
  }, [])

  const toggleBookmark = useCallback((lessonId: string) => {
    setProgress((current) => {
      const bookmarked = current.bookmarkedLessonIds.includes(lessonId)
      return {
        ...current,
        bookmarkedLessonIds: bookmarked
          ? current.bookmarkedLessonIds.filter((id) => id !== lessonId)
          : [...current.bookmarkedLessonIds, lessonId],
      }
    })
    setShouldPersist(true)
  }, [])

  const saveQuizScore = useCallback((lessonId: string, score: number, total: number) => {
    setProgress((current) => ({
      ...current,
      quizScores: {
        ...current.quizScores,
        [lessonId]: { score, total, completedAt: new Date().toISOString() },
      },
    }))
    setShouldPersist(true)
  }, [])

  const value = useMemo<EducationContextValue>(
    () => ({ ...progress, storageError, completeLesson, setReadingProgress, toggleBookmark, saveQuizScore }),
    [progress, storageError, completeLesson, setReadingProgress, toggleBookmark, saveQuizScore],
  )

  return <EducationContext.Provider value={value}>{children}</EducationContext.Provider>
}

export function useEducation() {
  const context = useContext(EducationContext)
  if (!context) throw new Error('useEducation must be used inside <EducationProvider>')
  return context
}
