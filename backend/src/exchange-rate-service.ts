import {
  FOREIGN_CURRENCIES,
  MAX_RATE_AGE_DAYS,
  parseReferenceRates,
  selectLatestReferenceRecords,
  type ReferenceRateSnapshot
} from "./exchange-rates.js";

export const RATE_CACHE_MS = 60 * 60 * 1000;
export const RATE_FALLBACK_MS = 24 * 60 * 60 * 1000;
export const RATE_RETRY_MS = 5 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ExchangeRateResponse
  extends ReferenceRateSnapshot {
  stale: boolean;
}

async function fetchProviderRates(): Promise<unknown> {
  const url = new URL(
    "https://api.frankfurter.dev/v2/rates"
  );

  url.searchParams.set("base", "INR");
  url.searchParams.set(
    "quotes",
    FOREIGN_CURRENCIES.join(",")
  );

  const requestedAt = new Date();

  const endDate =
    requestedAt.toISOString().slice(0, 10);

  const startDate = new Date(
    requestedAt.getTime() -
    MAX_RATE_AGE_DAYS * DAY_MS
  ).toISOString().slice(0, 10);

  url.searchParams.set("from", startDate);
  url.searchParams.set("to", endDate);

  const response = await fetch(url, {
    headers: {
      Accept: "application/json"
    },
    redirect: "error",
    signal: AbortSignal.timeout(5000)
  });

  if (!response.ok) {
    throw new Error("Exchange rate provider unavailable");
  }

  if (
    !response.headers.get("content-type")
      ?.toLowerCase().includes("application/json")
  ) {
    throw new Error("Invalid exchange rate response");
  }

  const data: unknown = await response.json();

  return selectLatestReferenceRecords(
    data,
    requestedAt
  );
}

export function createExchangeRateService(
  load: () => Promise<unknown> = fetchProviderRates,
  now: () => Date = () => new Date()
) {
  let cached: ReferenceRateSnapshot | null = null;

  let refreshing:
    Promise<ExchangeRateResponse> | null = null;

  let retryAfter = 0;

  function usableCache(
    time: Date,
    maximumAge: number
  ): ReferenceRateSnapshot | null {
    if (!cached) return null;

    const age =
      time.getTime() -
      Date.parse(cached.retrievedAt);

    if (age < 0 || age >= maximumAge) {
      return null;
    }

    const today = Date.parse(
      `${time.toISOString().slice(0, 10)}T00:00:00.000Z`
    );

    const rates = cached.rates.filter((rate) => {
      const rateAge =
        today -
        Date.parse(`${rate.date}T00:00:00.000Z`);

      return (
        rateAge >= 0 &&
        rateAge <= MAX_RATE_AGE_DAYS * DAY_MS
      );
    });

    return rates.length > 0
      ? { ...cached, rates }
      : null;
  }

  async function getRates(): Promise<ExchangeRateResponse> {
    const time = now();

    const fresh = usableCache(time, RATE_CACHE_MS);

    if (fresh) {
      return { ...fresh, stale: false };
    }

    if (refreshing) {
      return refreshing;
    }

    if (time.getTime() < retryAfter) {
      const fallback = usableCache(
        time,
        RATE_FALLBACK_MS
      );

      if (fallback) {
        return { ...fallback, stale: true };
      }

      throw new Error("Exchange rates unavailable");
    }

    refreshing = (async () => {
      try {
        const data = await Promise.resolve().then(load);

        cached = parseReferenceRates(data, now());

        retryAfter = 0;

        return {
          ...cached,
          stale: false
        };
      } catch {
        const failureTime = now();

        retryAfter =
          failureTime.getTime() + RATE_RETRY_MS;

        const fallback = usableCache(
          failureTime,
          RATE_FALLBACK_MS
        );

        if (fallback) {
          return {
            ...fallback,
            stale: true
          };
        }

        throw new Error("Exchange rates unavailable");
      } finally {
        refreshing = null;
      }
    })();

    return refreshing;
  }

  return { getRates };
}

export const exchangeRateService =
  createExchangeRateService();
