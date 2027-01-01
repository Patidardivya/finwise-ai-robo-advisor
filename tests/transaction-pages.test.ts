import test from "node:test";
import assert from "node:assert/strict";

import {
  buildTransactionPagePath,
  decodeTransactionPage,
  TRANSACTION_PAGE_SIZE
} from "../src/utils/transactionPages";

const transaction = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  description: "Groceries",
  amountPaise: 125025,
  currency: "INR",
  type: "expense",
  category: "groceries",
  date: "2027-01-01",
  note: "Monthly purchase"
};

const response = {
  transactions: [transaction],
  limit: 25,
  nextCursor: null,
  matchingCount: 1,
  totalCount: 5,
  totals: {
    incomePaise: 0,
    expensePaise: 125025,
    currency: "INR"
  }
};

test("frontend uses the default page size", () => {
  assert.equal(TRANSACTION_PAGE_SIZE, 25);

  assert.equal(
    buildTransactionPagePath({}),
    "finance/transactions?limit=25"
  );
});

test("frontend query includes all selected filters", () => {
  const path = buildTransactionPagePath({
    limit: 50,
    q: "Groceries",
    type: "expense",
    category: "groceries",
    from: "2026-12-01",
    to: "2027-01-01",
    cursor: "YWJj"
  });

  const params = new URLSearchParams(
    path.split("?")[1]
  );

  assert.equal(params.get("limit"), "50");
  assert.equal(params.get("q"), "Groceries");
  assert.equal(params.get("type"), "expense");
  assert.equal(params.get("category"), "groceries");
  assert.equal(params.get("from"), "2026-12-01");
  assert.equal(params.get("to"), "2027-01-01");
  assert.equal(params.get("cursor"), "YWJj");
});

test("search parameters are safely URL encoded", () => {
  const search = "Food & limit=100%";

  const path = buildTransactionPagePath({
    q: search
  });

  const params = new URLSearchParams(
    path.split("?")[1]
  );

  assert.equal(params.get("q"), search);
  assert.equal(params.get("limit"), "25");
});

test("empty searches are omitted and surrounding spaces are trimmed", () => {
  assert.equal(
    buildTransactionPagePath({ q: "   " }),
    "finance/transactions?limit=25"
  );

  const path = buildTransactionPagePath({
    q: "  Rent  "
  });

  assert.equal(
    new URLSearchParams(path.split("?")[1]).get("q"),
    "Rent"
  );
});

test("invalid frontend filters and limits are rejected", () => {
  for (const input of [
    { limit: 0 },
    { limit: 101 },
    { limit: 1.5 },
    { limit: NaN },
    { cursor: "" },
    { cursor: "invalid!" },
    { q: "x".repeat(101) },
    { q: "text\u0000value" },
    { from: "2027-02-30" },
    { from: "2027-01-02", to: "2027-01-01" }
  ]) {
    assert.throws(() =>
      buildTransactionPagePath(input)
    );
  }
});

test("transaction page preserves exact INR monetary amounts", () => {
  const page = decodeTransactionPage(response);

  assert.equal(page.transactions[0].amount, 1250.25);
  assert.equal(page.totals.expenses, 1250.25);
  assert.equal(page.totals.income, 0);
  assert.equal(page.matchingCount, 1);
  assert.equal(page.totalCount, 5);
  assert.equal(page.nextCursor, null);
});

test("filtered totals can be larger than the visible page totals", () => {
  const page = decodeTransactionPage({
    ...response,
    limit: 1,
    nextCursor: "YWJj",
    matchingCount: 4,
    totalCount: 10,
    totals: {
      incomePaise: 400000,
      expensePaise: 250025,
      currency: "INR"
    }
  });

  assert.equal(page.transactions.length, 1);
  assert.equal(page.matchingCount, 4);
  assert.equal(page.totals.income, 4000);
  assert.equal(page.totals.expenses, 2500.25);
  assert.equal(page.nextCursor, "YWJj");
});

test("empty transaction pages are accepted", () => {
  const page = decodeTransactionPage({
    transactions: [],
    limit: 25,
    nextCursor: null,
    matchingCount: 0,
    totalCount: 10,
    totals: {
      incomePaise: 0,
      expensePaise: 0,
      currency: "INR"
    }
  });

  assert.deepEqual(page.transactions, []);
  assert.equal(page.matchingCount, 0);
  assert.equal(page.totalCount, 10);
});

test("invalid transaction records are rejected", () => {
  for (const row of [
    { ...transaction, id: "invalid" },
    { ...transaction, amountPaise: -1 },
    { ...transaction, amountPaise: 0 },
    { ...transaction, amountPaise: 100.5 },
    { ...transaction, currency: "USD" },
    { ...transaction, category: "salary" },
    { ...transaction, date: "2027-02-30" },
    { ...transaction, note: 123 }
  ]) {
    assert.throws(() =>
      decodeTransactionPage({
        ...response,
        transactions: [row]
      })
    );
  }
});

test("invalid transaction totals are rejected", () => {
  for (const totals of [
    { ...response.totals, incomePaise: -1 },
    { ...response.totals, expensePaise: 0.5 },
    { ...response.totals, currency: "GBP" },
    { ...response.totals, incomePaise: Infinity },
    { ...response.totals, expensePaise: "125025" }
  ]) {
    assert.throws(() =>
      decodeTransactionPage({
        ...response,
        totals
      })
    );
  }
});

test("inconsistent page boundaries and counts are rejected", () => {
  for (const invalid of [
    { ...response, limit: 0 },
    { ...response, limit: 101 },
    { ...response, matchingCount: 0 },
    { ...response, matchingCount: 6 },
    { ...response, nextCursor: "YWJj" },
    { ...response, nextCursor: "invalid!" },
    { ...response, totalCount: -1 }
  ]) {
    assert.throws(() =>
      decodeTransactionPage(invalid)
    );
  }
});

test("duplicate transaction IDs within a page are rejected", () => {
  assert.throws(() =>
    decodeTransactionPage({
      ...response,
      transactions: [transaction, transaction],
      matchingCount: 2
    })
  , /Duplicate transactions/);
});

test("malformed API responses are rejected", () => {
  for (const invalid of [
    null,
    [],
    {},
    "invalid",
    { ...response, transactions: null },
    { ...response, totals: null }
  ]) {
    assert.throws(() =>
      decodeTransactionPage(invalid)
    );
  }
});
