import { z } from "zod";

export const FOREIGN_CURRENCIES = [
  "USD",
  "GBP",
  "EUR",
  "CAD",
  "AUD",
  "JPY",
  "AED",
  "CHF",
  "SGD"
] as const;

export const DISPLAY_CURRENCIES = [
  "INR",
  ...FOREIGN_CURRENCIES
] as const;

export type DisplayCurrency =
  typeof DISPLAY_CURRENCIES[number];

export const RATE_SOURCE = "Frankfurter";

export const MAX_RATE_AGE_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

const rateSchema = z.object({
  base: z.literal("INR"),
  quote: z.enum(FOREIGN_CURRENCIES),
  rate: z.number().finite().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

const responseSchema = z.array(rateSchema)
  .min(1)
  .max(FOREIGN_CURRENCIES.length);

export interface ReferenceRate {
  currency: typeof FOREIGN_CURRENCIES[number];
  unitsPerInr: number;
  date: string;
}

export interface ReferenceRateSnapshot {
  base: "INR";
  source: typeof RATE_SOURCE;
  retrievedAt: string;
  rates: ReferenceRate[];
}

function parseDate(value: string): number {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Invalid exchange rate date");
  }

  return date.getTime();
}

export function parseReferenceRates(
  input: unknown,
  now = new Date()
): ReferenceRateSnapshot {
  const records = responseSchema.parse(input);

  const today = parseDate(
    now.toISOString().slice(0, 10)
  );

  const seen = new Set<string>();

  const rates: ReferenceRate[] = [];

  for (const record of records) {
    const rateDate = parseDate(record.date);

    if (rateDate > today) {
      throw new Error("Future exchange rate date");
    }

    if (seen.has(record.quote)) {
      throw new Error("Duplicate exchange rate currency");
    }

    seen.add(record.quote);

    if (
      today - rateDate >
      MAX_RATE_AGE_DAYS * DAY_MS
    ) {
      continue;
    }

    rates.push({
      currency: record.quote,
      unitsPerInr: record.rate,
      date: record.date
    });
  }

  if (rates.length === 0) {
    throw new Error("No usable exchange rates available");
  }

  return {
    base: "INR",
    source: RATE_SOURCE,
    retrievedAt: now.toISOString(),
    rates
  };
}

export function selectLatestReferenceRecords(
  input: unknown,
  now = new Date()
) {
  const records = z.array(rateSchema)
    .min(1)
    .max(
      FOREIGN_CURRENCIES.length *
      (MAX_RATE_AGE_DAYS + 1)
    )
    .parse(input);

  const today = parseDate(
    now.toISOString().slice(0, 10)
  );

  const earliest =
    today - MAX_RATE_AGE_DAYS * DAY_MS;

  const seen = new Set<string>();

  const latest = new Map<
    string,
    z.infer<typeof rateSchema>
  >();

  for (const record of records) {
    const date = parseDate(record.date);

    if (date > today) {
      throw new Error("Future exchange rate date");
    }

    if (date < earliest) {
      continue;
    }

    const key = `${record.quote}:${record.date}`;

    if (seen.has(key)) {
      throw new Error("Duplicate historical exchange rate");
    }

    seen.add(key);

    const previous = latest.get(record.quote);

    if (!previous || record.date > previous.date) {
      latest.set(record.quote, record);
    }
  }

  if (latest.size === 0) {
    throw new Error("No usable historical exchange rates");
  }

  return Array.from(latest.values());
}
