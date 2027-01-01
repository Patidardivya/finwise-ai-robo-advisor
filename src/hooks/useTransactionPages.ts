import { useEffect, useMemo, useState } from 'react'


import { fetchTransactionPage } from '../services/transactionPageService'

import {
  buildTransactionPagePath,
  type TransactionPage,
  type TransactionPageQuery,
} from '../utils/transactionPages'

interface Navigation {
  key: string
  revision: number
  history: string[]
}

export function useTransactionPages(
  query: Omit<TransactionPageQuery, 'cursor'>,
  revision: number,
  enabled: boolean,
) {
  const validation = useMemo(() => {
    if (!enabled) {
      return { key: null, error: null }
    }

    try {
      return {
        key: buildTransactionPagePath(query),
        error: null,
      }
    } catch (error) {
      return {
        key: null,
        error: error instanceof Error
          ? error.message
          : 'Invalid transaction filters.',
      }
    }
  }, [query, enabled])

  const key = validation.key

  const [navigation, setNavigation] =
    useState<Navigation | null>(null)

  const [retryCount, setRetryCount] = useState(0)

  const history =
    navigation?.key === key &&
    navigation.revision === revision
      ? navigation.history
      : []

  const cursor = history[history.length - 1]

  useEffect(() => {
    setNavigation(null)
  }, [key, revision])

  const currentRequest = useMemo(() => {
    if (!enabled || !key) return null

    return {
      query: { ...query, cursor },
      revision,
      retryCount,
      key,
    }
  }, [
    enabled,
    key,
    query,
    cursor,
    revision,
    retryCount,
  ])

  const [result, setResult] = useState<{
    request: typeof currentRequest
    page: TransactionPage | null
    error: string | null
  } | null>(null)

  useEffect(() => {
    if (!currentRequest) return

    let active = true

    const controller = new AbortController()

    const timer = window.setTimeout(() => {
      fetchTransactionPage(
        currentRequest.query,
        controller.signal,
      ).then((page) => {
        if (!active) return

        setResult({
          request: currentRequest,
          page,
          error: null,
        })
      }).catch((error: unknown) => {
        if (!active) return

        setResult({
          request: currentRequest,
          page: null,
          error: error instanceof Error
            ? error.message
            : 'Unable to load transactions.',
        })
      })
    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [currentRequest])

  const current =
    result?.request === currentRequest
      ? result
      : null

  const page = current?.page ?? null

  function next() {
    if (!key || !page?.nextCursor) return

    setNavigation({
      key,
      revision,
      history: [...history, page.nextCursor],
    })
  }

  function previous() {
    if (!key || history.length === 0) return

    setNavigation({
      key,
      revision,
      history: history.slice(0, -1),
    })
  }

  function retry() {
    setRetryCount((count) => count + 1)
  }

  return {
    page,
    pageNumber: history.length + 1,
    hasPrevious: history.length > 0,
    hasNext: Boolean(page?.nextCursor),
    loading: currentRequest !== null && current === null,
    error: validation.error ?? current?.error ?? null,
    next,
    previous,
    retry,
  }
}
