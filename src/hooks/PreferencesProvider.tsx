import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

import { useAuth } from '@/hooks/AuthProvider'
import { useDisplayExchangeRates } from '@/hooks/useDisplayExchangeRates'
import { USE_MOCK_API, getAccessToken } from '@/services/apiClient'
import {
  settingsService,
  type SettingsPatch,
} from '@/services/settingsService'

import {
  MOCK_NOTIFICATIONS,
  MOCK_NOTIFICATION_PREFS,
  MOCK_PROFILE,
} from '@/data/mockData'

import type {
  AppNotification,
  CurrencyCode,
  NotificationPreferences,
  ThemePreference,
  UserProfile,
} from '@/types/app'

import type { UserSettingsDto } from '@/types/api'
import {
  formatCurrency,
  formatDisplayCurrency,
  isCurrencyCode,
  type CurrencyFormatOptions,
} from '@/utils/format'

const THEME_KEY = 'finwise-theme'

const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  budgetAlerts: false,
  goalReminders: false,
  weeklySummary: false,
  mentorTips: false,
}

interface PreferencesContextValue {
  theme: ThemePreference
  resolvedTheme: 'light' | 'dark'
  setTheme: (theme: ThemePreference) => void
  toggleTheme: () => void
  currency: CurrencyCode
  settingsReady: boolean
  currencyNotice: string | null
  setCurrency: (currency: CurrencyCode) => void
  themeStorageError: string | null
  money: (amount: number, options?: CurrencyFormatOptions) => string
  baseMoney: (amount: number, options?: CurrencyFormatOptions) => string
  profile: UserProfile
  setProfile: (profile: UserProfile) => void
  notificationPrefs: NotificationPreferences
  setNotificationPrefs: (prefs: NotificationPreferences) => void
  notifications: AppNotification[]
  markAllNotificationsRead: () => void
}

const PreferencesContext =
  createContext<PreferencesContextValue | null>(null)

function readStoredTheme(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_KEY)

    if (
      stored === 'light' ||
      stored === 'dark' ||
      stored === 'system'
    ) {
      return stored
    }
  } catch {
    // Use the system theme if storage is unavailable.
  }

  return 'system'
}

const darkQuery = () =>
  window.matchMedia('(prefers-color-scheme: dark)')

function subscribeSystemTheme(onChange: () => void) {
  const mq = darkQuery()

  mq.addEventListener('change', onChange)

  return () => mq.removeEventListener('change', onChange)
}

export function PreferencesProvider({
  children,
}: {
  children: ReactNode
}) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [theme, setThemeState] =
    useState<ThemePreference>(readStoredTheme)

  const [themeStorageError, setThemeStorageError] =
    useState<string | null>(null)

  const [currency, setCurrencyState] =
    useState<CurrencyCode>('INR')

  const [demoProfile, setProfile] =
    useState<UserProfile>(MOCK_PROFILE)

  const [notificationPrefs, setNotificationState] =
    useState<NotificationPreferences>(
      USE_MOCK_API
        ? MOCK_NOTIFICATION_PREFS
        : DEFAULT_NOTIFICATIONS,
    )

  const [notifications, setNotifications] =
    useState<AppNotification[]>(
      USE_MOCK_API ? MOCK_NOTIFICATIONS : [],
    )

  const [loadedUserId, setLoadedUserId] =
    useState<string | null>(null)

  const activeUserId = useRef<string | null>(null)
  const revision = useRef(0)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())

  const systemDark = useSyncExternalStore(
    subscribeSystemTheme,
    () => darkQuery().matches,
  )

  const resolvedTheme =
    theme === 'system'
      ? systemDark ? 'dark' : 'light'
      : theme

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

  const applySettings = useCallback((settings: UserSettingsDto) => {
    setThemeState(settings.theme)
    setCurrencyState(
      isCurrencyCode(settings.currency)
        ? settings.currency
        : 'INR',
    )
    setNotificationState(settings.notifications)
  }, [])

  useEffect(() => {
    if (USE_MOCK_API) return

    activeUserId.current = userId
    revision.current += 1
    saveQueue.current = Promise.resolve()

    setLoadedUserId(null)
    setCurrencyState('INR')
    setNotificationState(DEFAULT_NOTIFICATIONS)
    setThemeStorageError(null)

    if (!userId) {
      setThemeState(readStoredTheme())
      return
    }

    let cancelled = false
    const token = getAccessToken()

    settingsService.getSettings()
      .then((settings) => {
        if (
          cancelled ||
          getAccessToken() !== token
        ) return

        applySettings(settings)
        setLoadedUserId(userId)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setThemeStorageError(
            error instanceof Error
              ? error.message
              : 'Unable to load account settings.',
          )
        }
      })

    return () => {
      cancelled = true
    }
  }, [userId, applySettings])

  useEffect(() => {
    document.documentElement.classList.toggle(
      'dark',
      resolvedTheme === 'dark',
    )
  }, [resolvedTheme])

  const saveSettings = useCallback((patch: SettingsPatch) => {
    if (!userId || loadedUserId !== userId) {
      setThemeStorageError(
        'Account settings are not ready. Please sign in again if the problem continues.',
      )
      return
    }

    const token = getAccessToken()
    const requestRevision = ++revision.current

    setThemeStorageError(null)

    const sessionIsCurrent = () =>
      activeUserId.current === userId &&
      getAccessToken() === token

    const isLatest = () =>
      sessionIsCurrent() &&
      revision.current === requestRevision

    saveQueue.current = saveQueue.current.then(async () => {
      if (!sessionIsCurrent()) return

      try {
        const saved = await settingsService.updateSettings(patch)

        if (isLatest()) {
          applySettings(saved)
          setThemeStorageError(null)
        }
      } catch {
        if (!isLatest()) return

        setThemeStorageError(
          'Unable to save account settings. Check your connection.',
        )

        try {
          const saved = await settingsService.getSettings()
          if (isLatest()) applySettings(saved)
        } catch {
          // Keep the visible synchronization error.
        }
      }
    })
  }, [userId, loadedUserId, applySettings])

  const setTheme = useCallback((next: ThemePreference) => {
    if (!USE_MOCK_API && userId) {
      if (loadedUserId === userId) {
        setThemeState(next)
      }

      saveSettings({ theme: next })
      return
    }

    setThemeState(next)

    try {
      localStorage.setItem(THEME_KEY, next)
      setThemeStorageError(null)
    } catch {
      setThemeStorageError('Browser storage is unavailable.')
    }
  }, [userId, loadedUserId, saveSettings])

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }, [resolvedTheme, setTheme])

  const setCurrency = useCallback((next: CurrencyCode) => {
    if (USE_MOCK_API) return

    if (userId && loadedUserId === userId) {
      setCurrencyState(next)
      saveSettings({ currency: next })
    }
  }, [userId, loadedUserId, saveSettings])

  const setNotificationPrefs = useCallback(
    (next: NotificationPreferences) => {
      if (USE_MOCK_API) {
        setNotificationState(next)
        return
      }

      if (loadedUserId === userId && userId) {
        setNotificationState(next)
      }

      saveSettings({ notifications: next })
    },
    [userId, loadedUserId, saveSettings],
  )

  const settingsReady =
    Boolean(userId && loadedUserId === userId)

  const preferredCurrency =
    !USE_MOCK_API && settingsReady
      ? currency
      : 'INR'

  const { rate, status, source } =
    useDisplayExchangeRates(
      userId,
      preferredCurrency,
    )

  const unitsPerInr = rate?.unitsPerInr ?? null

  const money = useCallback(
    (amount: number, options?: CurrencyFormatOptions) =>
      formatDisplayCurrency(
        amount,
        preferredCurrency,
        unitsPerInr,
        options,
      ),
    [preferredCurrency, unitsPerInr],
  )

  const baseMoney = useCallback(
    (amount: number, options?: CurrencyFormatOptions) =>
      formatCurrency(amount, 'INR', options),
    [],
  )

  const currencyNotice =
    preferredCurrency === 'INR'
      ? null
      : rate
        ? `Approximate ${preferredCurrency} display. 1 INR = ${rate.unitsPerInr} ${preferredCurrency}. ${source ?? 'Reference'} rate dated ${rate.date}.${status === 'cached' ? ' Using cached reference rates.' : ''} Financial entries and CSV imports remain in INR.`
        : status === 'loading'
          ? `Loading ${preferredCurrency} exchange rates. Showing INR temporarily.`
          : `${preferredCurrency} exchange rates are unavailable. Showing INR temporarily.`

  const markAllNotificationsRead = useCallback(() => {
    setNotifications(
      (list) => list.map((n) => ({ ...n, read: true })),
    )
  }, [])

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
      currency: preferredCurrency,
      settingsReady,
      currencyNotice,
      setCurrency,
      themeStorageError,
      money,
      baseMoney,
      profile,
      setProfile,
      notificationPrefs,
      setNotificationPrefs,
      notifications,
      markAllNotificationsRead,
    }),
    [
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
      preferredCurrency,
      settingsReady,
      currencyNotice,
      setCurrency,
      themeStorageError,
      money,
      baseMoney,
      profile,
      setProfile,
      notificationPrefs,
      setNotificationPrefs,
      notifications,
      markAllNotificationsRead,
    ],
  )

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext)

  if (!ctx) {
    throw new Error(
      'usePreferences must be used inside <PreferencesProvider>',
    )
  }

  return ctx
}