import { useEffect, useState } from 'react'
import type { CurrencyCode } from '../types/app'
import { getAccessToken, USE_MOCK_API } from '../services/apiClient'
import { exchangeRateService } from '../services/exchangeRateService'
import {
  getUsableReferenceRate,
  type ExchangeRateSnapshot,
} from '../utils/exchangeRates'

const REFRESH_MS = 5 * 60 * 1000
const CLOCK_CHECK_MS = 30 * 1000

interface RateState {
  userId: string
  token: string
  snapshot: ExchangeRateSnapshot | null
  failed: boolean
}

export function useDisplayExchangeRates(
  userId: string | null,
  currency: CurrencyCode,
) {
  const token = getAccessToken()

  const enabled =
    !USE_MOCK_API &&
    Boolean(userId && token) &&
    currency !== 'INR'

  const [state, setState] =
    useState<RateState | null>(null)

  const [clock, setClock] = useState(Date.now)

  useEffect(() => {
    if (!enabled || !userId || !token) {
      setState(null)
      return
    }

    let cancelled = false
    let pending = false

    const controller = new AbortController()

    function sessionIsCurrent() {
      return !cancelled && getAccessToken() === token
    }

    async function refresh() {
      if (pending || !sessionIsCurrent()) return

      pending = true

      try {
        const snapshot = await exchangeRateService.getRates(
          AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(12000),
          ]),
        )

        if (!sessionIsCurrent()) return

        setState({
          userId: userId!,
          token: token!,
          snapshot,
          failed: false,
        })

        setClock(Date.now())

      } catch {
        if (!sessionIsCurrent()) return

        setState((previous) => ({
          userId: userId!,
          token: token!,
          snapshot:
            previous?.userId === userId &&
            previous.token === token
              ? previous.snapshot
              : null,
          failed: true,
        }))

      } finally {
        pending = false
      }
    }

    function onVisible() {
      if (document.visibilityState === 'visible') {
        setClock(Date.now())
        void refresh()
      }
    }

    void refresh()

    const refreshTimer = window.setInterval(
      () => void refresh(),
      REFRESH_MS,
    )

    const clockTimer = window.setInterval(
      () => setClock(Date.now()),
      CLOCK_CHECK_MS,
    )

    document.addEventListener(
      'visibilitychange',
      onVisible,
    )

    return () => {
      cancelled = true
      controller.abort()

      window.clearInterval(refreshTimer)
      window.clearInterval(clockTimer)

      document.removeEventListener(
        'visibilitychange',
        onVisible,
      )
    }
  }, [enabled, userId, token])

  const current =
    enabled &&
    state?.userId === userId &&
    state.token === token
      ? state
      : null

  const rate = getUsableReferenceRate(
    current?.snapshot ?? null,
    currency,
    Math.max(clock, Date.now()),
  )

  const stale = Boolean(
    current?.failed || current?.snapshot?.stale,
  )

  const status =
    currency === 'INR'
      ? 'base'
      : rate
        ? stale ? 'cached' : 'ready'
        : !enabled || current
          ? 'unavailable'
          : 'loading'

  return {
    rate,
    status,
    source: rate ? current?.snapshot?.source ?? null : null,
  }
}
