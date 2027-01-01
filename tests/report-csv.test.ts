import test from "node:test";
import assert from "node:assert/strict";

import {
  serializeTransactionReportCsv
} from "../src/utils/reportCsv";

import {
  filterReportTransactions
} from "../src/utils/reports";

import type { Transaction } from "../src/types/finance";

const transaction: Transaction = {
  id: "csv-test",
  date: "2027-01-01",
  description: "Groceries",
  amount: 1250.25,
  type: "expense",
  category: "groceries",
  note: "Monthly shopping"
};

test("CSV exports include the correct header and original INR amounts", () => {
  const csv = serializeTransactionReportCsv([transaction]);

  assert.equal(
    csv,
    '\uFEFFdate,description,amount,type,category,note\r\n' +
    '"2027-01-01","Groceries",1250.25,"expense","groceries","Monthly shopping"\r\n'
  );
});

test("CSV amounts preserve two decimal places", () => {
  for (const [amount, expected] of [
    [0.01, "0.01"],
    [50, "50.00"],
    [1250.5, "1250.50"]
  ] as const) {
    const csv = serializeTransactionReportCsv([
      { ...transaction, amount }
    ]);

    assert.ok(csv.includes(`,${expected},`));
  }
});

test("CSV correctly escapes commas and quotation marks", () => {
  const csv = serializeTransactionReportCsv([
    {
      ...transaction,
      description: 'Food, "fresh fruit"'
    }
  ]);

  assert.ok(csv.includes('"Food, ""fresh fruit"""'));
});

test("CSV neutralizes common spreadsheet formula prefixes", () => {
  for (const value of [
    "=1+1",
    "+1+1",
    "-1+1",
    "@SUM(1,1)",
    "  =1+1",
    "\t=1+1",
    "＝1+1"
  ]) {
    const csv = serializeTransactionReportCsv([
      {
        ...transaction,
        description: value,
        note: value
      }
    ]);

    assert.ok(csv.includes(`"'${value}"`));
    assert.ok(!csv.includes(`,"${value}",`));
  }
});

test("CSV preserves Unicode and handles missing notes", () => {
  const csv = serializeTransactionReportCsv([
    {
      ...transaction,
      description: "खरीदारी",
      note: undefined
    }
  ]);

  assert.ok(csv.includes('"खरीदारी"'));
  assert.ok(csv.endsWith(',""\r\n'));
});

test("empty CSV exports contain only a header", () => {
  assert.equal(
    serializeTransactionReportCsv([]),
    "\uFEFFdate,description,amount,type,category,note\r\n"
  );
});

test("CSV exports reject sub-paise amounts", () => {
  assert.throws(() =>
    serializeTransactionReportCsv([
      { ...transaction, amount: 0.001 }
    ])
  );
});

test("CSV exports only transactions selected by the report range", () => {
  const records = [
    transaction,
    {
      ...transaction,
      id: "outside",
      date: "2026-12-31",
      description: "Outside period"
    }
  ];

  const selected = filterReportTransactions(
    records,
    {
      startDate: "2027-01-01",
      endDate: "2027-01-01"
    }
  );

  const csv = serializeTransactionReportCsv(selected);

  assert.ok(csv.includes("Groceries"));
  assert.ok(!csv.includes("Outside period"));
});
