import test from "node:test";
import assert from "node:assert/strict";
import {
  prepareTransactionImport,
  validateImportReceipt,
  IMPORT_MAX_BODY_BYTES
} from "../src/utils/transactionImport";
import { findCsvDuplicates } from "../src/utils/transactionDuplicates";

import {
  parseTransactionCsv,
  CSV_MAX_BYTES,
  CSV_MAX_ROWS
} from "../src/utils/transactionCsv";

const header = "date,description,amount,type,category";
const valid = "2027-01-01,Groceries,1250.50,expense,groceries";

test("valid CSV records preserve transaction data", () => {
  const result = parseTransactionCsv([
    header,
    "2027-01-01,Salary,25000,income,salary",
    valid
  ].join("\n"));

  assert.equal(result.canImport, true);
  assert.equal(result.rows.length, 2);

  assert.deepEqual(result.rows[1].transaction, {
    date: "2027-01-01",
    description: "Groceries",
    amount: 1250.5,
    type: "expense",
    category: "groceries"
  });
});

test("CSV supports quotes, commas, BOM and Windows line endings", () => {
  const result = parseTransactionCsv(
    "\uFEFF" + header + ",note\r\n" +
    '2027-01-01,"Food, drinks and ""snacks""",250.75,expense,dining,"Paid in cash"'
  );

  assert.equal(result.canImport, true);

  assert.equal(
    result.rows[0].transaction?.description,
    'Food, drinks and "snacks"'
  );

  assert.equal(result.rows[0].transaction?.note, "Paid in cash");
  assert.equal(result.rows[0].transaction?.amount, 250.75);
});

test("blank lines preserve original CSV line numbers", () => {
  const result = parseTransactionCsv(
    header + "\n\n" + valid + "\n\n" + valid
  );

  assert.equal(result.canImport, true);

  assert.deepEqual(
    result.rows.map((row) => row.line),
    [3, 5]
  );
});

test("invalid or unexpected CSV headers are rejected", () => {
  for (const invalidHeader of [
    "date,amount",
    "description,date,amount,type,category",
    header + ",password"
  ]) {
    const result = parseTransactionCsv(
      invalidHeader + "\n" + valid
    );

    assert.equal(result.canImport, false);
    assert.ok(result.fileErrors.length > 0);
  }
});

test("empty and header-only CSV files are rejected", () => {
  for (const content of ["", "   ", header, header + "\n"]) {
    const result = parseTransactionCsv(content);

    assert.equal(result.canImport, false);
    assert.ok(result.fileErrors.length > 0);
  }
});

test("oversized UTF-8 CSV content is rejected", () => {
  const result = parseTransactionCsv(
    "\u00e9".repeat(CSV_MAX_BYTES / 2 + 1)
  );

  assert.equal(result.canImport, false);
  assert.match(result.fileErrors[0], /exceeds/);
});

test("CSV transaction row limits are enforced", () => {
  const accepted = parseTransactionCsv(
    [header, ...Array(CSV_MAX_ROWS).fill(valid)].join("\n")
  );

  assert.equal(accepted.canImport, true);

  const rejected = parseTransactionCsv(
    [header, ...Array(CSV_MAX_ROWS + 1).fill(valid)].join("\n")
  );

  assert.equal(rejected.canImport, false);
  assert.ok(rejected.fileErrors.length > 0);
});

test("invalid amounts and monetary boundaries are handled", () => {
  for (const amount of [
    "0",
    "-100",
    "1.001",
    "1e3",
    "NaN",
    "1000000000.01"
  ]) {
    const result = parseTransactionCsv(
      `${header}\n2027-01-01,Test,${amount},expense,other`
    );

    assert.equal(result.canImport, false);
    assert.equal(result.rows[0].transaction, null);
  }

  for (const amount of ["0.01", "1000000000"]) {
    const result = parseTransactionCsv(
      `${header}\n2027-01-01,Test,${amount},expense,other`
    );

    assert.equal(result.canImport, true);
  }
});

test("invalid dates, types and categories are rejected", () => {
  for (const row of [
    "2027-02-29,Test,100,expense,other",
    "2027-01-01,Test,100,transfer,other",
    "2027-01-01,Test,100,expense,salary",
    "2027-01-01,Test,100,expense,unknown"
  ]) {
    const result = parseTransactionCsv(header + "\n" + row);

    assert.equal(result.canImport, false);
    assert.ok(result.rows[0].errors.length > 0);
  }
});

test("description, note and control character limits are enforced", () => {
  const oversizedDescription = parseTransactionCsv(
    `${header}\n2027-01-01,${"x".repeat(201)},100,expense,other`
  );

  assert.equal(oversizedDescription.canImport, false);

  const oversizedNote = parseTransactionCsv(
    `${header},note\n2027-01-01,Test,100,expense,other,${"x".repeat(501)}`
  );

  assert.equal(oversizedNote.canImport, false);

  const control = parseTransactionCsv(
    `${header}\n2027-01-01,Test\u0000,100,expense,other`
  );

  assert.equal(control.canImport, false);
});

test("malformed CSV quotations are rejected", () => {
  for (const row of [
    '2027-01-01,"Unclosed,100,expense,other',
    '2027-01-01,"Test"x,100,expense,other',
    '2027-01-01,Te"st,100,expense,other'
  ]) {
    const result = parseTransactionCsv(header + "\n" + row);

    assert.equal(result.canImport, false);
    assert.ok(result.rows[0].errors.length > 0);
  }
});

test("mixed valid and invalid rows cannot be imported together", () => {
  const result = parseTransactionCsv([
    header,
    valid,
    "2027-01-01,Incomplete,100",
    "2027-01-01,Test,-100,expense,other"
  ].join("\n"));

  assert.equal(result.rows.length, 3);
  assert.notEqual(result.rows[0].transaction, null);
  assert.equal(result.rows[1].transaction, null);
  assert.equal(result.rows[2].transaction, null);
  assert.equal(result.canImport, false);
});

test("CSV detects repeated transactions within the uploaded file", () => {
  const preview = parseTransactionCsv([
    header,
    valid,
    valid
  ].join("\n"));

  assert.deepEqual(
    findCsvDuplicates(preview.rows, []),
    [
      {
        line: 2,
        matchesExisting: false,
        repeatedInFile: true
      },
      {
        line: 3,
        matchesExisting: false,
        repeatedInFile: true
      }
    ]
  );
});

test("CSV detects matching existing account transactions", () => {
  const preview = parseTransactionCsv(
    header + "\n" + valid
  );

  const existing = [{
    ...preview.rows[0].transaction!,
    description: "  GROCERIES  ",
    note: "Different note"
  }];

  assert.deepEqual(
    findCsvDuplicates(preview.rows, existing),
    [{
      line: 2,
      matchesExisting: true,
      repeatedInFile: false
    }]
  );
});

test("CSV distinguishes different dates and amounts", () => {
  const preview = parseTransactionCsv([
    header,
    valid,
    "2027-01-02,Groceries,1250.50,expense,groceries",
    "2027-01-01,Groceries,1250.51,expense,groceries"
  ].join("\n"));

  assert.deepEqual(
    findCsvDuplicates(preview.rows, []),
    []
  );
});

test("CSV detects both existing matches and repeated file rows", () => {
  const preview = parseTransactionCsv([
    header,
    valid,
    valid
  ].join("\n"));

  const existing = [
    preview.rows[0].transaction!
  ];

  const warnings = findCsvDuplicates(
    preview.rows,
    existing
  );

  assert.equal(warnings.length, 2);

  assert.ok(warnings.every(
    (warning) =>
      warning.matchesExisting &&
      warning.repeatedInFile
  ));
});

test("CSV duplicate detection ignores invalid rows", () => {
  const preview = parseTransactionCsv([
    header,
    valid,
    "2027-01-01,Invalid,-500,expense,groceries"
  ].join("\n"));

  assert.equal(preview.canImport, false);

  assert.deepEqual(
    findCsvDuplicates(preview.rows, []),
    []
  );
});

const importRequestId =
  "550e8400-e29b-41d4-a716-446655440000";

test("CSV import requests preserve exact monetary values", () => {
  const preview = parseTransactionCsv(
    header + "\n" + valid
  );

  const prepared = prepareTransactionImport(
    preview,
    importRequestId
  );

  const body = JSON.parse(prepared.body);

  assert.equal(prepared.count, 1);
  assert.equal(body.requestId, importRequestId);
  assert.equal(body.transactions[0].amountPaise, 125050);
  assert.equal(body.transactions[0].currency, "INR");
  assert.equal("amount" in body.transactions[0], false);
});

test("CSV import requests reject invalid previews", () => {
  const preview = parseTransactionCsv(
    header + "\n2027-01-01,Invalid,-500,expense,groceries"
  );

  assert.throws(
    () => prepareTransactionImport(preview, importRequestId),
    /validation/
  );
});

test("CSV import requests enforce the UTF-8 JSON body limit", () => {
  const preview = parseTransactionCsv([
    header + ",note",
    ...Array.from(
      { length: 100 },
      () => valid + "," + "é".repeat(200)
    )
  ].join("\n"));

  assert.equal(preview.canImport, true);
  assert.equal(IMPORT_MAX_BODY_BYTES, 16384);

  assert.throws(
    () => prepareTransactionImport(preview, importRequestId),
    /request limit/
  );
});

test("CSV import preparation produces stable retry payloads", () => {
  const preview = parseTransactionCsv(
    header + "\n" + valid
  );

  assert.deepEqual(
    prepareTransactionImport(preview, importRequestId),
    prepareTransactionImport(preview, importRequestId)
  );
});

test("CSV import receipts verify the original request and count", () => {
  const prepared = prepareTransactionImport(
    parseTransactionCsv(header + "\n" + valid),
    importRequestId
  );

  for (const replayed of [false, true]) {
    const receipt = {
      requestId: importRequestId,
      importedCount: 1,
      replayed
    };

    assert.deepEqual(
      validateImportReceipt(receipt, prepared),
      receipt
    );
  }

  assert.throws(
    () => validateImportReceipt({
      requestId: importRequestId,
      importedCount: 2,
      replayed: false
    }, prepared),
    /could not be verified/
  );

  assert.throws(
    () => validateImportReceipt({
      requestId: "incorrect-request",
      importedCount: 1,
      replayed: false
    }, prepared)
  );

  assert.throws(
    () => validateImportReceipt(null, prepared)
  );
});
