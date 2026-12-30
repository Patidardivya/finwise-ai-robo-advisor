import { request, requestNoContent } from './apiClient'
import type { LearningProgress } from '@/types/education'

interface EducationProgressResponse {
  schemaVersion: number
  progress: LearningProgress
}

export const educationService = {
  async getProgress(): Promise<LearningProgress> {
    const result = await request<EducationProgressResponse>(
      'education/progress',
    )

    if (result.schemaVersion !== 1) {
      throw new Error('Unsupported learning progress version.')
    }

    return result.progress
  },

  async saveProgress(progress: LearningProgress): Promise<void> {
    await requestNoContent('education/progress', {
      method: 'PUT',
      body: JSON.stringify({ progress }),
    })
  },
}