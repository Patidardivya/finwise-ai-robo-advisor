import {
  USE_MOCK_API,
  getAccessToken,
  request,
} from './apiClient'

import {
  validateImportReceipt,
  type PreparedTransactionImport,
  type TransactionImportReceipt,
} from '@/utils/transactionImport'

export async function importTransactions(
  prepared: PreparedTransactionImport,
): Promise<TransactionImportReceipt> {
  if (USE_MOCK_API) {
    throw new Error(
      'Permanent CSV imports require the real FinWise API.',
    )
  }

  const token = getAccessToken()

  if (!token) {
    throw new Error('Please sign in before importing transactions.')
  }

  const result = await request<unknown>(
    'finance/transactions/import',
    {
      method: 'POST',
      body: prepared.body,
      signal: AbortSignal.timeout(30000),
    },
  )

  if (getAccessToken() !== token) {
    throw new Error('The authentication session changed during import.')
  }

  return validateImportReceipt(result, prepared)
}
