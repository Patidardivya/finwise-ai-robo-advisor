import test from "node:test";
import assert from "node:assert/strict";

import {
  CURRENCY_OPTIONS,
  isCurrencyCode,
  formatCurrency,
  formatDisplayCurrency,
  resolveDisplayCurrency
} from "../src/utils/format";

test("all ten display currencies are supported", () => {
  assert.equal(CURRENCY_OPTIONS.length, 10);

  assert.equal(
    new Set(CURRENCY_OPTIONS.map((c) => c.code)).size,
    10
  );

  for (const currency of [
    "INR", "USD", "GBP", "EUR", "CAD",
    "AUD", "JPY", "AED", "CHF", "SGD"
  ]) {
    assert.equal(isCurrencyCode(currency), true);
  }

  assert.equal(isCurrencyCode("INVALID"), false);
});

test("original INR formatting remains unchanged", () => {
  for (const amount of [0, 100, 1234.56, -500]) {
    assert.equal(
      formatDisplayCurrency(amount, "INR"),
      formatCurrency(amount, "INR")
    );
  }
});

test("USD amounts are converted rather than relabeled", () => {
  assert.equal(
    formatDisplayCurrency(50000, "USD", 0.011),
    "$550.00"
  );
});

test("GBP amounts are converted correctly", () => {
  assert.equal(
    formatDisplayCurrency(50000, "GBP", 0.009),
    "\u00a3450.00"
  );
});

test("converted values support fractional monetary amounts", () => {
  assert.equal(
    formatDisplayCurrency(123.45, "USD", 0.011),
    "$1.36"
  );
});

test("missing and invalid exchange rates fall back to INR", () => {
  for (const rate of [
    undefined, null, 0, -1, NaN, Infinity
  ]) {
    assert.equal(
      resolveDisplayCurrency("USD", rate),
      "INR"
    );

    assert.equal(
      formatDisplayCurrency(50000, "USD", rate),
      formatCurrency(50000, "INR")
    );
  }
});

test("Japanese yen uses whole currency units", () => {
  const expected = new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(175.5);

  assert.equal(
    formatDisplayCurrency(100, "JPY", 1.755),
    expected
  );
});

test("negative and signed amounts remain meaningful", () => {
  assert.equal(
    formatDisplayCurrency(-1000, "USD", 0.011),
    "-$11.00"
  );

  assert.equal(
    formatDisplayCurrency(
      1000,
      "USD",
      0.011,
      { signed: true }
    ),
    "+$11.00"
  );
});

test("all supported currencies produce formatted amounts", () => {
  for (const { code } of CURRENCY_OPTIONS) {
    const result = formatDisplayCurrency(
      1000,
      code,
      0.5
    );

    assert.ok(result.length > 0);
    assert.equal(result.includes("NaN"), false);
  }
});

test("compact currency formatting is supported", () => {
  assert.equal(
    formatDisplayCurrency(
      200000,
      "USD",
      0.01,
      { compact: true }
    ),
    "$2K"
  );
});

test("invalid original monetary amounts are rejected", () => {
  for (const amount of [NaN, Infinity, 1.001]) {
    assert.throws(
      () => formatDisplayCurrency(
        amount,
        "USD",
        0.011
      )
    );
  }
});

test("INR is never converted to another value", () => {
  assert.equal(
    formatDisplayCurrency(100, "INR", 5),
    formatCurrency(100, "INR")
  );
});
