import { request } from './apiClient'
import {
  parseExchangeRateSnapshot,
  type ExchangeRateSnapshot,
} from '../utils/exchangeRates'

export const exchangeRateService = {
  async getRates(
    signal?: AbortSignal,
  ): Promise<ExchangeRateSnapshot> {
    const response = await request<unknown>(
      'exchange-rates',
      { signal },
    )

    return parseExchangeRateSnapshot(response)
  },
}
