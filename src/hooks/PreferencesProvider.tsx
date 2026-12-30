import { useAuth } from '@/hooks/AuthProvider'
import { USE_MOCK_API } from '@/services/apiClient'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { MOCK_NOTIFICATIONS, MOCK_NOTIFICATION_PREFS, MOCK_PROFILE } from '@/data/mockData'
import type {
  AppNotification,
  CurrencyCode,
  NotificationPreferences,
  ThemePreference,
  UserProfile,
} from '@/types/app'
import { formatCurrency, type CurrencyFormatOptions } from '@/utils/format'

const THEME_KEY = 'finwise-theme'

interface PreferencesContextValue {
  theme: ThemePreference
  resolvedTheme: 'light' | 'dark'
  setTheme: (theme: ThemePreference) => void
  toggleTheme: () => void
  currency: CurrencyCode
  setCurrency: (currency: CurrencyCode) => void
  themeStorageError: string | null
  money: (amount: number, options?: CurrencyFormatOptions) => string
  profile: UserProfile
  setProfile: (profile: UserProfile) => void
  notificationPrefs: NotificationPreferences
  setNotificationPrefs: (prefs: NotificationPreferences) => void
  notifications: AppNotification[]
  markAllNotificationsRead: () => void
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

function readStoredTheme(): { preference: ThemePreference; error: string | null } {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') return { preference: stored, error: null }
    return { preference: 'light', error: null }
  } catch {
    return {
      preference: 'light',
      error: 'Browser storage is unavailable. Theme changes will last only until you refresh.',
    }
  }
}

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

function subscribeSystemTheme(onChange: () => void) {
  const mq = darkQuery()
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [storedTheme] = useState(readStoredTheme)
  const [theme, setThemeState] = useState<ThemePreference>(storedTheme.preference)
  const [themeStorageError, setThemeStorageError] = useState<string | null>(storedTheme.error)
  const systemDark = useSyncExternalStore(subscribeSystemTheme, () => darkQuery().matches)
  const resolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  const [currency, setCurrency] = useState<CurrencyCode>('INR')
  const { user } = useAuth()

  const [demoProfile, setProfile] = useState<UserProfile>(MOCK_PROFILE)

  const profile = useMemo<UserProfile>(
    () => USE_MOCK_API
      ? demoProfile
      : {
          name: user?.name ?? '',
          email: user?.email ?? '',
          location: '',
        },
    [demoProfile, user],
  )
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(MOCK_NOTIFICATION_PREFS)
  const [notifications, setNotifications] = useState<AppNotification[]>(USE_MOCK_API ? MOCK_NOTIFICATIONS : [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark')
  }, [resolvedTheme])

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next)
    try {
      localStorage.setItem(THEME_KEY, next)
      setThemeStorageError(null)
    } catch {
      setThemeStorageError('Browser storage is unavailable. Theme changes will last only until you refresh.')
    }
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }, [resolvedTheme, setTheme])

  const money = useCallback(
    (amount: number, options?: CurrencyFormatOptions) => formatCurrency(amount, currency, options),
    [currency],
  )

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((list) => list.map((n) => ({ ...n, read: true })))
  }, [])

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
      currency,
      setCurrency,
      themeStorageError,
      money,
      profile,
      setProfile,
      notificationPrefs,
      setNotificationPrefs,
      notifications,
      markAllNotificationsRead,
    }),
    [theme, resolvedTheme, setTheme, toggleTheme, currency, themeStorageError, money, profile, notificationPrefs, notifications, markAllNotificationsRead],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext)
  if (!ctx) throw new Error('usePreferences must be used inside <PreferencesProvider>')
  return ctx
}
