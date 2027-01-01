export type CurrencyCode = 'INR' | 'USD' | 'GBP' | 'EUR' | 'CAD' | 'AUD' | 'JPY' | 'AED' | 'CHF' | 'SGD'

export type ThemePreference = 'light' | 'dark' | 'system'

export interface UserProfile {
  name: string
  email: string
  location: string
}

export interface NotificationPreferences {
  budgetAlerts: boolean
  goalReminders: boolean
  weeklySummary: boolean
  mentorTips: boolean
}

export interface AppNotification {
  id: string
  title: string
  body: string
  time: string
  read: boolean
}

export type ChatRole = 'user' | 'assistant'

export interface ChatMessage {
  id: string
  role: ChatRole
  content: string
  createdAt: string
}

export type AsyncStatus = 'loading' | 'error' | 'ready'
