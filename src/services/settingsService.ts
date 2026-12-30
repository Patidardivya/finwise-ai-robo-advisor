import { request } from './apiClient'
import type { UserSettingsDto } from '@/types/api'
import type {
  ThemePreference,
  NotificationPreferences,
} from '@/types/app'

export interface SettingsPatch {
  theme?: ThemePreference
  currency?: 'INR'
  notifications?: Partial<NotificationPreferences>
}

export const settingsService = {
  getSettings() {
    return request<UserSettingsDto>('settings')
  },

  updateSettings(settings: SettingsPatch) {
    return request<UserSettingsDto>('settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    })
  },
}