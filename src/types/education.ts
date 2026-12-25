export type EducationCategoryId =
  | 'fundamentals'
  | 'saving-planning'
  | 'banking-credit'
  | 'investment-fundamentals'
  | 'financial-safety'
  | 'tax-awareness'

export type LessonDifficulty = 'Beginner' | 'Intermediate' | 'Advanced'

export interface EducationCategory {
  id: EducationCategoryId
  title: string
  description: string
}

export interface LessonSection {
  heading: string
  body: string
}

export interface QuizOption {
  id: string
  text: string
}

export interface QuizQuestion {
  id: string
  prompt: string
  options: QuizOption[]
  correctOptionId: string
  explanation: string
}

export interface EducationLesson {
  id: string
  categoryId: EducationCategoryId
  title: string
  difficulty: LessonDifficulty
  readingMinutes: number
  objectives: string[]
  introduction: string
  sections: LessonSection[]
  practicalExample: string
  takeaways: string[]
  quiz: QuizQuestion[]
}

export interface LearningProgress {
  completedLessonIds: string[]
  completedAt: Record<string, string>
  readingProgress: Record<string, number>
  bookmarkedLessonIds: string[]
  quizScores: Record<string, { score: number; total: number; completedAt: string }>
}
