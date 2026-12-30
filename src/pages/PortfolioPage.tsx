import { useEffect, useState, type FormEvent } from 'react'
import { LineChart, Target } from 'lucide-react'

import { Button } from '@/components/common/Button'
import { Card, CardBody, CardHeader } from '@/components/common/Card'
import { PageHeader } from '@/components/common/PageHeader'
import { ProgressBar } from '@/components/common/ProgressBar'
import { ErrorState, PageSkeleton } from '@/components/common/States'
import { USE_MOCK_API } from '@/services/apiClient'

import {
  portfolioService,
  type Questionnaire,
  type RiskAssessment,
  type PortfolioSimulation,
} from '@/services/portfolioService'

const assetLabels = {
  EQUITY: 'Equity',
  FIXED_INCOME: 'Fixed income',
  CASH: 'Cash',
}

export default function PortfolioPage() {
  const [questionnaire, setQuestionnaire] =
    useState<Questionnaire | null>(null)

  const [assessment, setAssessment] =
    useState<RiskAssessment | null>(null)

  const [portfolio, setPortfolio] =
    useState<PortfolioSimulation | null>(null)

  const [answers, setAnswers] =
    useState<Record<string, number>>({})

  const [loading, setLoading] = useState(true)
  const [loadKey, setLoadKey] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const [busy, setBusy] =
    useState<'assessment' | 'portfolio' | null>(null)

  useEffect(() => {
    if (USE_MOCK_API) return

    let cancelled = false

    setLoading(true)
    setError(null)

    Promise.all([
      portfolioService.getQuestionnaire(),
      portfolioService.getRiskProfile(),
      portfolioService.getLatestPortfolio(),
    ])
      .then(([questions, risk, savedPortfolio]) => {
        if (cancelled) return

        setQuestionnaire(questions)
        setAssessment(risk.assessment)
        setPortfolio(savedPortfolio.portfolio)

        if (
          risk.assessment?.questionnaireVersion === questions.version
        ) {
          setAnswers(risk.assessment.answers)
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Unable to load portfolio data.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [loadKey])

  async function handleAssessment(event: FormEvent) {
    event.preventDefault()

    if (!questionnaire || busy) return

    if (
      questionnaire.questions.some(
        (question) => answers[question.id] === undefined,
      )
    ) {
      setError('Please answer every question.')
      return
    }

    setBusy('assessment')
    setError(null)

    try {
      const result = await portfolioService.submitAssessment(
        questionnaire.version,
        answers,
      )

      setAssessment(result.assessment)
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Risk assessment failed.',
      )
    } finally {
      setBusy(null)
    }
  }

  async function handleGenerate() {
    if (!assessment || busy) return

    setBusy('portfolio')
    setError(null)

    try {
      const result = await portfolioService.generatePortfolio()
      setPortfolio(result.portfolio)
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Portfolio generation failed.',
      )
    } finally {
      setBusy(null)
    }
  }

  if (USE_MOCK_API) {
    return (
      <Card>
        <ErrorState
          title="Portfolio API unavailable"
          description="Connect the Express backend to use Portfolio Planner."
        />
      </Card>
    )
  }

  if (loading) return <PageSkeleton label="Loading portfolio planner" />

  if (!questionnaire) {
    return (
      <Card>
        <ErrorState
          description={error ?? 'Unable to load questionnaire.'}
          onRetry={() => setLoadKey((value) => value + 1)}
        />
      </Card>
    )
  }

  const answered = questionnaire.questions.filter(
    (question) => answers[question.id] !== undefined,
  ).length

  const portfolioIsOlder =
    portfolio !== null &&
    assessment !== null &&
    portfolio.riskAssessmentId !== assessment.id

  return (
    <div className="flex flex-col gap-6 animate-rise">
      <PageHeader
        title="Portfolio Planner"
        description="Complete your investor questionnaire and explore an illustrative portfolio simulation."
      />

      <p className="rounded-xl border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
        This educational prototype uses an unvalidated risk assessment
        and rule-based allocation model. It is not a personal investment
        recommendation.
      </p>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive-soft p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Investor questionnaire"
            description={`${answered} of ${questionnaire.questions.length} answered`}
            icon={<Target className="size-5 text-primary" />}
          />
          <CardBody className="gap-5">
            <ProgressBar
              value={answered}
              max={questionnaire.questions.length}
              label="Questionnaire completion"
            />

            <form onSubmit={handleAssessment} className="flex flex-col gap-6">
              {questionnaire.questions.map((question, index) => (
                <fieldset
                  key={question.id}
                  disabled={busy !== null}
                  className="flex flex-col gap-2"
                >
                  <legend className="mb-2 text-sm font-bold">
                    {index + 1}. {question.question}
                  </legend>

                  {question.options.map((option) => (
                    <label
                      key={option.value}
                      className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 text-sm hover:bg-muted"
                    >
                      <input
                        type="radio"
                        name={question.id}
                        value={option.value}
                        checked={answers[question.id] === option.value}
                        onChange={() => {
                          setAnswers((current) => ({
                            ...current,
                            [question.id]: option.value,
                          }))
                        }}
                        className="accent-primary"
                      />
                      {option.label}
                    </label>
                  ))}
                </fieldset>
              ))}

              <Button
                type="submit"
                loading={busy === 'assessment'}
                disabled={
                  answered !== questionnaire.questions.length ||
                  busy !== null
                }
              >
                Save risk assessment
              </Button>
            </form>
          </CardBody>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader
              title="Your risk assessment"
              description="Latest saved prototype assessment"
            />

            <CardBody className="gap-5">
              {assessment ? (
                <>
                  <div>
                    <p className="text-4xl font-extrabold">
                      {assessment.riskScore}/100
                    </p>
                    <p className="mt-1 text-sm font-bold text-primary-strong">
                      {assessment.riskLevel}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-semibold">
                      Risk tolerance: {assessment.toleranceScore}/100
                    </p>
                    <ProgressBar
                      value={assessment.toleranceScore}
                      max={100}
                      label="Risk tolerance score"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-semibold">
                      Risk capacity: {assessment.capacityScore}/100
                    </p>
                    <ProgressBar
                      value={assessment.capacityScore}
                      max={100}
                      label="Risk capacity score"
                    />
                  </div>

                  <Button
                    variant="ai"
                    onClick={handleGenerate}
                    loading={busy === 'portfolio'}
                    disabled={busy !== null}
                  >
                    Generate portfolio simulation
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Complete the questionnaire to save your first risk assessment.
                </p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Portfolio simulation"
              description={
                portfolio
                  ? `Engine: ${portfolio.engineVersion}`
                  : 'No saved simulation yet'
              }
              icon={<LineChart className="size-5 text-primary" />}
            />

            <CardBody className="gap-4">
              {portfolio ? (
                <>
                  {portfolioIsOlder && (
                    <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                      This simulation belongs to an earlier assessment.
                      Generate a new simulation to use your latest profile.
                    </p>
                  )}

                  <p className="text-sm font-semibold">
                    Source profile: {portfolio.riskAssessment.riskLevel}
                    {' '}- {portfolio.riskAssessment.riskScore}/100
                  </p>

                  {portfolio.allocations.map((allocation) => (
                    <div key={allocation.assetClass} className="flex flex-col gap-2">
                      <div className="flex justify-between text-sm font-semibold">
                        <span>{assetLabels[allocation.assetClass]}</span>
                        <span>{allocation.percentage}%</span>
                      </div>

                      <ProgressBar
                        value={allocation.percentage}
                        max={100}
                        label={assetLabels[allocation.assetClass]}
                      />
                    </div>
                  ))}

                  <p className="border-t border-border pt-3 text-sm font-bold">
                    Total allocation: {portfolio.totalAllocation}%
                  </p>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {portfolio.notice}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Your saved allocation simulation will appear here.
                </p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}