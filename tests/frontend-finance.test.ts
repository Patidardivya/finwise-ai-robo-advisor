import test from "node:test";
import assert from "node:assert/strict";

import {
  rupeesToPaise,
  paiseToRupees,
  addMoney,
  subtractMoney,
  sumMoney,
  divideMoney
} from "../src/utils/money";

import {
  summarizeMonth,
  categoryTotals,
  monthlySeries,
  previousMonthKey,
  budgetStatus,
  monthsUntil,
  projectGoal
} from "../src/utils/finance";

import {
  parseAmount,
  parseAmountOrZero
} from "../src/utils/validation";

import {
  isValidISODate
} from "../src/utils/format";

import type {
  Transaction,
  SavingsGoal
} from "../src/types/finance";

const transactions: Transaction[] = [
  {
    id: "1",
    description: "Salary",
    amount: 1000,
    type: "income",
    category: "salary",
    date: "2026-01-01"
  },
  {
    id: "2",
    description: "Groceries A",
    amount: 200.25,
    type: "expense",
    category: "groceries",
    date: "2026-01-05"
  },
  {
    id: "3",
    description: "Groceries B",
    amount: 99.75,
    type: "expense",
    category: "groceries",
    date: "2026-01-10"
  },
  {
    id: "4",
    description: "Housing",
    amount: 200,
    type: "expense",
    category: "housing",
    date: "2026-01-15"
  },
  {
    id: "5",
    description: "February expense",
    amount: 50,
    type: "expense",
    category: "transport",
    date: "2026-02-01"
  }
];

const goal: SavingsGoal = {
  id: "goal-1",
  name: "Test Goal",
  targetAmount: 1000,
  savedAmount: 700,
  targetDate: "2026-04-01",
  createdAt: "2026-01-01",
  contributions: []
};

test("rupees and paise conversion is accurate", () => {
  assert.equal(rupeesToPaise(125.75), 12575);
  assert.equal(paiseToRupees(12575), 125.75);
  assert.equal(rupeesToPaise(-10.5), -1050);
});

test("sub-paise and invalid monetary values are rejected", () => {
  assert.throws(() => rupeesToPaise(1.001));
  assert.throws(() => rupeesToPaise(Infinity));
  assert.throws(() => rupeesToPaise(NaN));
  assert.throws(() => paiseToRupees(10.5));
});

test("money addition avoids floating-point errors", () => {
  assert.equal(addMoney(0.1, 0.2), 0.3);
  assert.equal(subtractMoney(0.3, 0.1), 0.2);
  assert.equal(sumMoney([0.1, 0.2, 0.3]), 0.6);
});

test("money division uses correct rounding", () => {
  assert.equal(divideMoney(100, 3), 33.33);
  assert.equal(divideMoney(100, 3, "up"), 33.34);
  assert.throws(() => divideMoney(100, 0));
});

test("Indian currency amount input is parsed correctly", () => {
  assert.equal(parseAmount("1,23,456.78"), 123456.78);
  assert.equal(parseAmount("2500.25"), 2500.25);
  assert.equal(parseAmountOrZero("0"), 0);
});

test("invalid amount inputs are rejected", () => {
  for (const input of [
    "",
    "-100",
    "abc",
    "12.345",
    "1,2,3",
    "0"
  ]) {
    assert.equal(parseAmount(input), null);
  }
});

test("monthly dashboard totals are correct", () => {
  const summary = summarizeMonth(transactions, "2026-01");

  assert.equal(summary.income, 1000);
  assert.equal(summary.expenses, 500);
  assert.equal(summary.net, 500);
  assert.equal(summary.savingsRate, 0.5);
});

test("month without income has no savings rate", () => {
  const summary = summarizeMonth(transactions, "2026-02");

  assert.equal(summary.income, 0);
  assert.equal(summary.expenses, 50);
  assert.equal(summary.net, -50);
  assert.equal(summary.savingsRate, null);
});

test("monthly series includes empty calendar months", () => {
  const series = monthlySeries(transactions, [
    "2026-01",
    "2026-02",
    "2026-03"
  ]);

  assert.equal(series.length, 3);
  assert.equal(series[2].income, 0);
  assert.equal(series[2].expenses, 0);
  assert.equal(series[2].net, 0);
});

test("category totals exclude income and other months", () => {
  const totals = categoryTotals(transactions, "2026-01");

  assert.equal(totals.length, 2);

  assert.deepEqual(totals[0], {
    category: "groceries",
    amount: 300,
    share: 0.6
  });

  assert.deepEqual(totals[1], {
    category: "housing",
    amount: 200,
    share: 0.4
  });
});

test("budget status correctly identifies spending levels", () => {
  const getStatus = (limit: number) =>
    budgetStatus(
      {
        id: "budget-1",
        category: "groceries",
        limit
      },
      transactions,
      "2026-01"
    );

  assert.equal(getStatus(400).state, "on-track");
  assert.equal(getStatus(350).state, "near-limit");
  assert.equal(getStatus(300).ratio, 1);
  assert.equal(getStatus(250).state, "over");
  assert.equal(getStatus(250).remaining, -50);
});

test("savings goal projection calculates remaining amount", () => {
  const result = projectGoal(goal, "2026-01-01");

  assert.equal(result.remaining, 300);
  assert.equal(result.progress, 0.7);
  assert.equal(result.monthsLeft, 3);
  assert.equal(result.monthlyNeeded, 100);
  assert.equal(result.isComplete, false);
  assert.equal(result.isPastDue, false);
});

test("completed and overdue goals are handled correctly", () => {
  const completed = projectGoal(
    { ...goal, savedAmount: 1200 },
    "2026-01-01"
  );

  assert.equal(completed.remaining, 0);
  assert.equal(completed.progress, 1);
  assert.equal(completed.isComplete, true);
  assert.equal(completed.monthlyNeeded, 0);

  const overdue = projectGoal(goal, "2026-05-01");

  assert.equal(overdue.isPastDue, true);
  assert.equal(overdue.monthlyNeeded, null);
});

test("calendar calculations handle year boundaries", () => {
  assert.equal(previousMonthKey("2026-01"), "2025-12");

  assert.equal(
    monthsUntil("2026-01-01", "2026-04-01"),
    3
  );

  assert.equal(
    monthsUntil("2026-01-01", "2026-01-15"),
    1
  );

  assert.equal(
    monthsUntil("2026-04-01", "2026-01-01"),
    0
  );
});

test("calendar date validation handles leap years", () => {
  assert.equal(isValidISODate("2024-02-29"), true);
  assert.equal(isValidISODate("2026-02-29"), false);
  assert.equal(isValidISODate("2026-04-31"), false);
  assert.equal(isValidISODate("2026-13-01"), false);
});