import { useState } from 'react'
import { Button } from '@/components/common/Button'
import { Card, CardBody, CardHeader } from '@/components/common/Card'
import type { QuizQuestion } from '@/types/education'

interface QuizComponentProps {
  lessonId: string
  questions: QuizQuestion[]
  previousScore?: { score: number; total: number }
  onSaveScore: (score: number, total: number) => void
}

export function QuizComponent({ lessonId, questions, previousScore, onSaveScore }: QuizComponentProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<number | null>(null)
  const [error, setError] = useState(false)

  function submitQuiz() {
    if (questions.some((question) => !answers[question.id])) {
      setError(true)
      return
    }
    const score = questions.filter((question) => answers[question.id] === question.correctOptionId).length
    setResult(score)
    setError(false)
    onSaveScore(score, questions.length)
  }

  return (
    <Card>
      <CardHeader
        title="Quick knowledge check"
        description="Choose one answer for each question. You can try again whenever you like."
      />
      <CardBody className="gap-6 pt-4">
        {questions.map((question, index) => (
          <fieldset key={`${lessonId}-${question.id}`} className="flex flex-col gap-3">
            <legend className="font-bold">
              <span className="mr-2 text-primary-strong">{index + 1}.</span>
              {question.prompt}
            </legend>
            <div className="flex flex-col gap-2">
              {question.options.map((option) => {
                const isCorrect = result !== null && option.id === question.correctOptionId
                const isWrongChoice = result !== null && answers[question.id] === option.id && !isCorrect
                return (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm leading-relaxed transition-colors ${
                      isCorrect
                        ? 'border-primary/50 bg-primary-soft'
                        : isWrongChoice
                          ? 'border-destructive/40 bg-destructive-soft'
                          : 'border-border hover:bg-muted/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${lessonId}-${question.id}`}
                      value={option.id}
                      checked={answers[question.id] === option.id}
                      onChange={() => {
                        setAnswers((current) => ({ ...current, [question.id]: option.id }))
                        setResult(null)
                      }}
                      className="mt-1 accent-primary"
                    />
                    <span>{option.text}</span>
                  </label>
                )
              })}
            </div>
            {result !== null && (
              <p className="rounded-lg bg-muted/60 p-3 text-sm leading-relaxed text-muted-foreground">
                <strong className="text-foreground">{answers[question.id] === question.correctOptionId ? 'Correct. ' : 'Review. '}</strong>
                {question.explanation}
              </p>
            )}
          </fieldset>
        ))}
        {error && <p role="alert" className="text-sm font-medium text-destructive">Choose an answer for each question before submitting.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div aria-live="polite" className="text-sm text-muted-foreground">
            {result !== null ? (
              <strong className="text-foreground">Your score: {result} of {questions.length}</strong>
            ) : previousScore ? (
              <>Previous score: {previousScore.score} of {previousScore.total}</>
            ) : (
              'No quiz attempt yet'
            )}
          </div>
          <Button onClick={submitQuiz}>{result === null ? 'Submit answers' : 'Try again'}</Button>
        </div>
      </CardBody>
    </Card>
  )
}
