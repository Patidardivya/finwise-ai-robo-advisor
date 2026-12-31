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

import {
  summarizeRecordedPeriod,
  compareMonthlyCategories,
  recordedWeekdayPattern
} from "../src/utils/analytics";

import { buildObservations } from "../src/utils/observations";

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

test("recorded period totals and weighted savings rate are accurate", () => {
  const result = summarizeRecordedPeriod(transactions);

  assert.deepEqual(result, {
    income: 1000,
    expenses: 550,
    net: 450,
    transactionCount: 5,
    savingsRate: 0.45
  });
});

test("empty and expense-only periods have no savings rate", () => {
  const empty = summarizeRecordedPeriod([]);

  assert.equal(empty.income, 0);
  assert.equal(empty.expenses, 0);
  assert.equal(empty.transactionCount, 0);
  assert.equal(empty.savingsRate, null);

  const expensesOnly = summarizeRecordedPeriod(
    transactions.filter((t) => t.type === "expense")
  );

  assert.equal(expensesOnly.income, 0);
  assert.equal(expensesOnly.net, -550);
  assert.equal(expensesOnly.savingsRate, null);
});

test("negative savings rates remain accurate", () => {
  const result = summarizeRecordedPeriod([
    { ...transactions[0], amount: 100 },
    { ...transactions[1], amount: 150 }
  ]);

  assert.equal(result.net, -50);
  assert.equal(result.savingsRate, -0.5);
});

test("missing previous month is not treated as zero spending", () => {
  const result = compareMonthlyCategories(
    transactions,
    "2026-01"
  );

  assert.equal(result.hasCurrentRecords, true);
  assert.equal(result.hasPreviousRecords, false);
  assert.equal(result.previousMonth, "2025-12");

  assert.ok(result.rows.length > 0);

  for (const row of result.rows) {
    assert.equal(row.before, null);
    assert.equal(row.difference, null);
    assert.equal(row.changeRate, null);
  }
});

test("missing current month is not treated as zero spending", () => {
  const result = compareMonthlyCategories(
    transactions,
    "2026-03"
  );

  assert.equal(result.hasCurrentRecords, false);
  assert.equal(result.hasPreviousRecords, true);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].before, 50);
  assert.equal(result.rows[0].now, null);
  assert.equal(result.rows[0].difference, null);
  assert.equal(result.rows[0].changeRate, null);
});

test("new and discontinued recorded categories are compared correctly", () => {
  const result = compareMonthlyCategories(
    transactions,
    "2026-02"
  );

  const transport = result.rows.find(
    (row) => row.category === "transport"
  );

  const groceries = result.rows.find(
    (row) => row.category === "groceries"
  );

  assert.equal(transport?.now, 50);
  assert.equal(transport?.before, 0);
  assert.equal(transport?.difference, 50);
  assert.equal(transport?.changeRate, null);

  assert.equal(groceries?.now, 0);
  assert.equal(groceries?.before, 300);
  assert.equal(groceries?.difference, -300);
  assert.equal(groceries?.changeRate, -1);
});

test("monthly comparison preserves paise across a year boundary", () => {
  const result = compareMonthlyCategories([
    {
      ...transactions[1],
      amount: 100,
      date: "2025-12-31"
    },
    {
      ...transactions[2],
      amount: 100.25,
      date: "2026-01-01"
    }
  ], "2026-01");

  assert.equal(result.previousMonth, "2025-12");
  assert.equal(result.rows[0].difference, 0.25);
  assert.equal(result.rows[0].changeRate, 0.0025);
});

test("empty transaction history produces no comparison rows", () => {
  const result = compareMonthlyCategories([], "2026-01");

  assert.equal(result.hasCurrentRecords, false);
  assert.equal(result.hasPreviousRecords, false);
  assert.deepEqual(result.rows, []);
});

const testMoney = (amount: number) => amount.toFixed(2);

test("observations remain empty when the selected month has no records", () => {
  assert.deepEqual(
    buildObservations(
      transactions,
      [],
      "2026-03",
      testMoney
    ),
    []
  );
});

test("expense-only months do not fabricate savings rates", () => {
  const result = buildObservations(
    transactions,
    [],
    "2026-02",
    testMoney
  );

  const savings = result.find(
    (o) => o.id === "savings-rate"
  );

  assert.equal(
    savings?.title,
    "No income recorded for this month"
  );

  assert.equal(savings?.tone, "neutral");
});

test("recorded cash-flow deficits receive an attention observation", () => {
  const result = buildObservations([
    { ...transactions[0], amount: 100 },
    { ...transactions[1], amount: 150 }
  ], [], "2026-01", testMoney);

  const savings = result.find(
    (o) => o.id === "savings-rate"
  );

  assert.equal(
    savings?.title,
    "Recorded expenses exceed recorded income"
  );

  assert.equal(savings?.tone, "attention");
  assert.match(savings?.detail ?? "", /-50\.00/);
});

test("historical observations exclude later months", () => {
  const history: Transaction[] = [
    ...transactions,
    {
      ...transactions[0],
      id: "feb-income",
      date: "2026-02-01",
      amount: 2000
    }
  ];

  const future: Transaction = {
    ...transactions[0],
    id: "future-income",
    date: "2026-03-01",
    amount: 10000
  };

  const before = buildObservations(
    history,
    [],
    "2026-02",
    testMoney
  );

  const after = buildObservations(
    [...history, future],
    [],
    "2026-02",
    testMoney
  );

  assert.deepEqual(before, after);

  assert.match(
    before.find((o) => o.id === "savings-rate")?.detail ?? "",
    /50\.0%/
  );
});

test("budget warnings receive priority", () => {
  const result = buildObservations(
    transactions,
    [{
      id: "budget-test",
      category: "groceries",
      limit: 300
    }],
    "2026-01",
    testMoney
  );

  assert.equal(result[0].id, "savings-rate");
  assert.equal(result[1].id, "budgets-near");
  assert.equal(result[1].tone, "attention");
});

test("largest expense categories are correctly identified", () => {
  const result = buildObservations(
    [transactions[3]],
    [],
    "2026-01",
    testMoney
  );

  const top = result.find(
    (o) => o.id === "top-category"
  );

  assert.equal(
    top?.title,
    "Housing is your largest recorded expense category"
  );
});

test("category observations handle new and discontinued spending", () => {
  const discontinued = buildObservations(
    transactions,
    [],
    "2026-02",
    testMoney
  ).find((o) => o.id === "biggest-change");

  assert.equal(
    discontinued?.title,
    "Groceries spending decreased by 300.00"
  );

  const added = buildObservations(
    [transactions[0], transactions[4]],
    [],
    "2026-02",
    testMoney
  ).find((o) => o.id === "biggest-change");

  assert.equal(
    added?.title,
    "Transport spending increased by 50.00"
  );

  const missingHistory = buildObservations(
    transactions,
    [],
    "2026-01",
    testMoney
  );

  assert.equal(
    missingHistory.some((o) => o.id === "biggest-change"),
    false
  );
});

test("weekday and weekend observations report the correct direction", () => {
  const weekday: Transaction = {
    ...transactions[1],
    date: "2026-01-05",
    amount: 100
  };

  const weekend: Transaction = {
    ...transactions[2],
    date: "2026-01-10",
    amount: 10
  };

  const result = buildObservations(
    [weekday, weekend],
    [],
    "2026-01",
    testMoney
  );

  assert.equal(
    result.find((o) => o.id === "weekend")?.title,
    "Recorded expense-day spending is higher on weekdays"
  );

  const reversed = buildObservations(
    [
      { ...weekday, amount: 10 },
      { ...weekend, amount: 100 }
    ],
    [],
    "2026-01",
    testMoney
  );

  assert.equal(
    reversed.find((o) => o.id === "weekend")?.title,
    "Recorded expense-day spending is higher on weekends"
  );
});

test("weekday averages combine transactions on the same date", () => {
  const result = recordedWeekdayPattern([
    { ...transactions[1], date: "2026-01-05", amount: 100 },
    { ...transactions[2], date: "2026-01-05", amount: 50 },
    { ...transactions[3], category: "groceries", date: "2026-01-12", amount: 50 }
  ], ["2026-01"]);

  const monday = result.rows.find((r) => r.day === "Mon");

  assert.equal(monday?.total, 200);
  assert.equal(monday?.recordedDays, 2);
  assert.equal(monday?.average, 100);
});

test("weekday analysis excludes housing, income and other months", () => {
  const result = recordedWeekdayPattern(
    transactions,
    ["2026-01"]
  );

  assert.equal(
    sumMoney(result.rows.map((r) => r.total)),
    300
  );

  assert.equal(
    result.rows.reduce((sum, r) => sum + r.recordedDays, 0),
    2
  );
});

test("weekend averages use total spending and recorded days", () => {
  const result = recordedWeekdayPattern([
    { ...transactions[1], date: "2026-01-10", amount: 60 },
    { ...transactions[2], date: "2026-01-11", amount: 20 },
    { ...transactions[4], date: "2026-01-11", amount: 20 }
  ], ["2026-01"]);

  assert.deepEqual(result.weekend, {
    total: 100,
    recordedDays: 2,
    average: 50
  });

  assert.equal(result.weekday.average, null);
});

test("missing weekday records produce unavailable averages", () => {
  const result = recordedWeekdayPattern([], ["2026-01"]);

  assert.equal(result.rows.length, 7);

  for (const row of result.rows) {
    assert.equal(row.average, null);
    assert.equal(row.recordedDays, 0);
  }

  assert.equal(result.weekday.average, null);
  assert.equal(result.weekend.average, null);
});
