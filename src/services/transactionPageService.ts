import { request } from './apiClient'

import {
  buildTransactionPagePath,
  decodeTransactionPage,
  TRANSACTION_PAGE_SIZE,
  type TransactionPage,
  type TransactionPageQuery,
} from '../utils/transactionPages'

export async function fetchTransactionPage(
  query: TransactionPageQuery,
  signal?: AbortSignal,
): Promise<TransactionPage> {
  const path = buildTransactionPagePath(query)

  const response = await request<unknown>(path, {
    method: 'GET',
    signal,
  })

  const page = decodeTransactionPage(response)

  if (page.limit !== (query.limit ?? TRANSACTION_PAGE_SIZE)) {
    throw new Error('Unexpected transaction page size.')
  }

  return page
}
