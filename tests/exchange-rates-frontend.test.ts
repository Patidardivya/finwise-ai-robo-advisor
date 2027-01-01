import test from "node:test";
import assert from "node:assert/strict";

import {
  parseExchangeRateSnapshot,
  getUsableReferenceRate
} from "../src/utils/exchangeRates";

const now = Date.parse("2027-01-01T12:00:00.000Z");

const snapshot = {
  base: "INR",
  source: "Frankfurter",
  retrievedAt: "2027-01-01T11:00:00.000Z",
  stale: false,
  rates: [{
    currency: "USD",
    unitsPerInr: 0.011,
    date: "2026-12-31"
  }]
};

test("valid frontend exchange rate responses are accepted", () => {
  const result = parseExchangeRateSnapshot(snapshot, now);

  assert.deepEqual(result, snapshot);

  assert.equal(
    getUsableReferenceRate(result, "USD", now)?.unitsPerInr,
    0.011
  );
});

test("missing currencies return no reference rate", () => {
  const result = parseExchangeRateSnapshot(snapshot, now);

  assert.equal(
    getUsableReferenceRate(result, "GBP", now),
    null
  );

  assert.equal(
    getUsableReferenceRate(result, "INR", now),
    null
  );
});

test("frontend reference rates expire automatically", () => {
  const result = parseExchangeRateSnapshot(snapshot, now);

  assert.equal(
    getUsableReferenceRate(
      result,
      "USD",
      now + 24 * 60 * 60 * 1000
    ),
    null
  );
});

test("stale cache information is preserved", () => {
  const result = parseExchangeRateSnapshot({
    ...snapshot,
    stale: true
  }, now);

  assert.equal(result.stale, true);
});

test("invalid and future reference rates are rejected", () => {
  for (const changes of [
    { unitsPerInr: -1 },
    { unitsPerInr: Infinity },
    { currency: "INVALID" },
    { currency: "INR" },
    { date: "2027-01-02" },
    { date: "2026-02-30" }
  ]) {
    assert.throws(() => parseExchangeRateSnapshot({
      ...snapshot,
      rates: [{ ...snapshot.rates[0], ...changes }]
    }, now));
  }
});

test("duplicate currencies are rejected", () => {
  assert.throws(() => parseExchangeRateSnapshot({
    ...snapshot,
    rates: [
      snapshot.rates[0],
      snapshot.rates[0]
    ]
  }, now));
});

test("outdated snapshots cannot be used", () => {
  assert.throws(() => parseExchangeRateSnapshot({
    ...snapshot,
    retrievedAt: "2026-12-30T12:00:00.000Z"
  }, now));
});

test("unsupported sources and malformed snapshots are rejected", () => {
  for (const input of [
    null,
    {},
    { ...snapshot, source: "Unknown" },
    { ...snapshot, base: "USD" },
    { ...snapshot, stale: "false" },
    { ...snapshot, rates: [] }
  ]) {
    assert.throws(
      () => parseExchangeRateSnapshot(input, now)
    );
  }
});
