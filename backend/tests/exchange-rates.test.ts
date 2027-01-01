import test from "node:test";
import assert from "node:assert/strict";

import {
  DISPLAY_CURRENCIES,
  FOREIGN_CURRENCIES,
  selectLatestReferenceRecords,
  parseReferenceRates
} from "../src/exchange-rates.js";

const now = new Date("2027-01-01T12:00:00.000Z");

const usd = {
  base: "INR",
  quote: "USD",
  rate: 0.011,
  date: "2026-12-31"
};

test("all ten display currencies are unique", () => {
  assert.equal(DISPLAY_CURRENCIES.length, 10);

  assert.equal(
    new Set(DISPLAY_CURRENCIES).size,
    10
  );

  assert.equal(FOREIGN_CURRENCIES.length, 9);
});

test("valid exchange rate data is preserved", () => {
  const result = parseReferenceRates([usd], now);

  assert.equal(result.base, "INR");
  assert.equal(result.source, "Frankfurter");

  assert.deepEqual(result.rates, [{
    currency: "USD",
    unitsPerInr: 0.011,
    date: "2026-12-31"
  }]);
});

test("multiple valid exchange rates are accepted", () => {
  const result = parseReferenceRates([
    usd,
    { ...usd, quote: "GBP", rate: 0.009 },
    { ...usd, quote: "EUR", rate: 0.010 }
  ], now);

  assert.equal(result.rates.length, 3);
});

test("invalid or unsupported currencies are rejected", () => {
  assert.throws(() => parseReferenceRates([
    { ...usd, base: "USD" }
  ], now));

  assert.throws(() => parseReferenceRates([
    { ...usd, quote: "INVALID" }
  ], now));
});

test("invalid exchange rate values are rejected", () => {
  for (const rate of [0, -1, NaN, Infinity, "0.011", null]) {
    assert.throws(() => parseReferenceRates([
      { ...usd, rate }
    ], now));
  }
});

test("invalid and future exchange rate dates are rejected", () => {
  assert.throws(() => parseReferenceRates([
    { ...usd, date: "2026-02-30" }
  ], now));

  assert.throws(() => parseReferenceRates([
    { ...usd, date: "2027-01-02" }
  ], now));
});

test("outdated rates are excluded", () => {
  const result = parseReferenceRates([
    usd,
    {
      ...usd,
      quote: "EUR",
      date: "2026-12-01"
    }
  ], now);

  assert.equal(result.rates.length, 1);
  assert.equal(result.rates[0].currency, "USD");

  assert.throws(() => parseReferenceRates([
    { ...usd, date: "2026-12-01" }
  ], now));
});

test("duplicate exchange rate records are rejected", () => {
  assert.throws(
    () => parseReferenceRates([usd, usd], now),
    /Duplicate/
  );
});

test("empty and malformed provider responses are rejected", () => {
  for (const input of [[], null, {}, "invalid"]) {
    assert.throws(
      () => parseReferenceRates(input, now)
    );
  }
});

test("historical rates select the latest date for each currency", () => {
  const result = selectLatestReferenceRecords([
    { ...usd, rate: 0.012, date: "2026-12-31" },
    { ...usd, rate: 0.010, date: "2026-12-29" },
    { ...usd, quote: "GBP", rate: 0.009 }
  ], now);

  assert.equal(result.length, 2);

  assert.equal(
    result.find((r) => r.quote === "USD")?.rate,
    0.012
  );
});

test("currencies can have different valid reference dates", () => {
  const records = selectLatestReferenceRecords([
    usd,
    {
      ...usd,
      quote: "GBP",
      date: "2026-12-29"
    }
  ], now);

  const result = parseReferenceRates(records, now);

  assert.equal(result.rates.length, 2);
  assert.equal(result.rates[1].date, "2026-12-29");
});

test("duplicate historical currency and date are rejected", () => {
  assert.throws(
    () => selectLatestReferenceRecords([usd, usd], now),
    /Duplicate/
  );
});

test("future historical dates remain prohibited", () => {
  assert.throws(
    () => selectLatestReferenceRecords([
      { ...usd, date: "2027-01-02" }
    ], now),
    /Future/
  );
});

test("malformed historical records are rejected", () => {
  for (const input of [
    null,
    {},
    [],
    [{ ...usd, rate: -1 }],
    [{ ...usd, date: "2026-02-30" }]
  ]) {
    assert.throws(
      () => selectLatestReferenceRecords(input, now)
    );
  }
});

test("outdated historical rates are excluded", () => {
  const result = selectLatestReferenceRecords([
    usd,
    {
      ...usd,
      quote: "EUR",
      date: "2026-12-01"
    }
  ], now);

  assert.equal(result.length, 1);
  assert.equal(result[0].quote, "USD");

  assert.throws(
    () => selectLatestReferenceRecords([
      { ...usd, date: "2026-12-01" }
    ], now),
    /No usable/
  );
});

test("oversized historical responses are rejected", () => {
  assert.throws(
    () => selectLatestReferenceRecords(
      Array.from({ length: 73 }, () => usd),
      now
    )
  );
});
