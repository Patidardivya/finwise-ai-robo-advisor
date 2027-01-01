import test from "node:test";
import assert from "node:assert/strict";

import {
  buildFinancialReport,
  filterReportTransactions,
  getReportRange,
  validateReportRange
} from "../src/utils/reports";

import type { Transaction } from "../src/types/finance";

const transactions: Transaction[] = [
  {
    id: "1",
    description: "Monthly salary",
    amount: 50000,
    type: "income",
    category: "salary",
    date: "2026-12-01"
  },
  {
    id: "2",
    description: "Groceries",
    amount: 2500.25,
    type: "expense",
    category: "groceries",
    date: "2026-12-15"
  },
  {
    id: "3",
    description: "Rent",
    amount: 10000,
    type: "expense",
    category: "housing",
    date: "2026-12-31"
  },
  {
    id: "4",
    description: "Freelance income",
    amount: 20000,
    type: "income",
    category: "freelance",
    date: "2027-01-01"
  },
  {
    id: "5",
    description: "Groceries",
    amount: 1500.75,
    type: "expense",
    category: "groceries",
    date: "2027-01-15"
  }
];

const fullRange = {
  startDate: "2026-12-01",
  endDate: "2027-01-31"
};

test("month-to-date report range is accurate", () => {
  assert.deepEqual(
    getReportRange("month", "2027-01-15"),
    {
      startDate: "2027-01-01",
      endDate: "2027-01-15"
    }
  );
});

test("quarter-to-date boundaries are accurate", () => {
  for (const [date, startDate] of [
    ["2027-03-31", "2027-01-01"],
    ["2027-04-01", "2027-04-01"],
    ["2027-08-15", "2027-07-01"],
    ["2027-12-31", "2027-10-01"]
  ]) {
    assert.deepEqual(
      getReportRange("quarter", date),
      { startDate, endDate: date }
    );
  }
});

test("year-to-date report range is accurate", () => {
  assert.deepEqual(
    getReportRange("year", "2027-08-20"),
    {
      startDate: "2027-01-01",
      endDate: "2027-08-20"
    }
  );
});

test("invalid and reversed date ranges are rejected", () => {
  for (const range of [
    { startDate: "2027-02-29", endDate: "2027-03-01" },
    { startDate: "2027-13-01", endDate: "2027-12-31" },
    { startDate: "2027-02-01", endDate: "2027-01-01" },
    { startDate: "", endDate: "2027-01-01" },
    { startDate: "0000-01-01", endDate: "2027-01-01" }
  ]) {
    assert.throws(() => validateReportRange(range));
  }
});

test("valid leap days and single-day ranges are accepted", () => {
  assert.doesNotThrow(() =>
    validateReportRange({
      startDate: "2028-02-29",
      endDate: "2028-02-29"
    })
  );
});

test("custom date ranges include both boundaries", () => {
  const result = filterReportTransactions(
    transactions,
    {
      startDate: "2026-12-31",
      endDate: "2027-01-01"
    }
  );

  assert.deepEqual(
    result.map((record) => record.id),
    ["4", "3"]
  );
});

test("full report totals preserve exact monetary amounts", () => {
  const result = buildFinancialReport(
    transactions,
    fullRange
  );

  assert.equal(result.currency, "INR");
  assert.equal(result.hasRecords, true);
  assert.equal(result.summary.income, 70000);
  assert.equal(result.summary.expenses, 14001);
  assert.equal(result.summary.net, 55999);
  assert.equal(result.summary.transactionCount, 5);
  assert.equal(result.summary.savingsRate, 55999 / 70000);
});

test("category breakdown combines expenses across months", () => {
  const result = buildFinancialReport(
    transactions,
    fullRange
  );

  assert.deepEqual(result.categories, [
    {
      category: "housing",
      amount: 10000,
      share: 10000 / 14001
    },
    {
      category: "groceries",
      amount: 4001,
      share: 4001 / 14001
    }
  ]);
});

test("monthly summaries handle calendar year boundaries", () => {
  const result = buildFinancialReport(
    transactions,
    fullRange
  );

  assert.deepEqual(
    result.monthly.map((row) => row.month),
    ["2026-12", "2027-01"]
  );

  assert.equal(result.monthly[0].income, 50000);
  assert.equal(result.monthly[0].expenses, 12500.25);
  assert.equal(result.monthly[1].income, 20000);
  assert.equal(result.monthly[1].expenses, 1500.75);
});

test("empty months remain distinguishable from recorded data", () => {
  const result = buildFinancialReport(
    transactions,
    {
      startDate: "2026-12-01",
      endDate: "2027-03-31"
    }
  );

  assert.equal(result.monthly.length, 4);
  assert.equal(result.monthly[2].hasRecords, false);
  assert.equal(result.monthly[2].transactionCount, 0);
  assert.equal(result.monthly[2].savingsRate, null);
  assert.equal(result.monthly[3].hasRecords, false);
});

test("empty reports do not fabricate financial records", () => {
  const result = buildFinancialReport([], fullRange);

  assert.equal(result.hasRecords, false);
  assert.equal(result.summary.income, 0);
  assert.equal(result.summary.expenses, 0);
  assert.equal(result.summary.net, 0);
  assert.equal(result.summary.savingsRate, null);
  assert.deepEqual(result.categories, []);
  assert.deepEqual(result.transactions, []);
});

test("expense-only reports have no savings rate", () => {
  const result = buildFinancialReport(
    [transactions[1]],
    fullRange
  );

  assert.equal(result.summary.income, 0);
  assert.equal(result.summary.net, -2500.25);
  assert.equal(result.summary.savingsRate, null);
});

test("negative savings rates are calculated correctly", () => {
  const result = buildFinancialReport([
    { ...transactions[0], amount: 100 },
    { ...transactions[1], amount: 150 }
  ], fullRange);

  assert.equal(result.summary.net, -50);
  assert.equal(result.summary.savingsRate, -0.5);
});

test("partial months exclude transactions outside the range", () => {
  const result = buildFinancialReport(
    transactions,
    {
      startDate: "2026-12-10",
      endDate: "2027-01-05"
    }
  );

  assert.equal(result.summary.income, 20000);
  assert.equal(result.summary.expenses, 12500.25);
  assert.equal(result.summary.transactionCount, 3);
  assert.equal(result.monthly[0].income, 0);
  assert.equal(result.monthly[1].expenses, 0);
});

test("report generation does not mutate original records", () => {
  const original = structuredClone(transactions);

  buildFinancialReport(transactions, fullRange);

  assert.deepEqual(transactions, original);
});
