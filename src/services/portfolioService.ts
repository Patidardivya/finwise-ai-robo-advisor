import { request } from './apiClient'

export type RiskLevel =
  | 'CONSERVATIVE'
  | 'MODERATE'
  | 'AGGRESSIVE'

export interface RiskQuestion {
  id: string
  category: 'tolerance' | 'capacity'
  question: string
  options: {
    value: number
    label: string
  }[]
}

export interface Questionnaire {
  version: number
  questions: RiskQuestion[]
}

export interface RiskAssessment {
  id: string
  questionnaireVersion: number
  answers: Record<string, number>
  toleranceScore: number
  capacityScore: number
  riskScore: number
  riskLevel: RiskLevel
  createdAt: string
}

export interface PortfolioSimulation {
  id: string
  riskAssessmentId: string
  engineVersion: string
  allocations: {
    assetClass: 'EQUITY' | 'FIXED_INCOME' | 'CASH'
    percentage: number
  }[]
  totalAllocation: number
  purpose: string
  notice: string
  createdAt: string
  riskAssessment: {
    id: string
    riskLevel: RiskLevel
    riskScore: number
    questionnaireVersion: number
    createdAt: string
  }
}

export const portfolioService = {
  getQuestionnaire() {
    return request<Questionnaire>('risk/questionnaire')
  },

  getRiskProfile() {
    return request<{ assessment: RiskAssessment | null }>(
      'risk/profile',
    )
  },

  submitAssessment(
    questionnaireVersion: number,
    answers: Record<string, number>,
  ) {
    return request<{ assessment: RiskAssessment }>(
      'risk/assess',
      {
        method: 'POST',
        body: JSON.stringify({
          questionnaireVersion,
          answers,
        }),
      },
    )
  },

  getLatestPortfolio() {
    return request<{ portfolio: PortfolioSimulation | null }>(
      'portfolio/latest',
    )
  },

  generatePortfolio() {
    return request<{ portfolio: PortfolioSimulation }>(
      'portfolio/generate',
      { method: 'POST' },
    )
  },
}