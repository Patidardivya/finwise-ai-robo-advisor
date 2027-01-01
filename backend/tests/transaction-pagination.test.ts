import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_TRANSACTION_LIMIT,
  MAX_TRANSACTION_LIMIT,
  TRANSACTION_CATEGORIES,
  parseTransactionPageQuery,
  encodeTransactionCursor,
  decodeTransactionCursor,
  escapeTransactionSearch
} from "../src/transaction-pagination.js";

const cursor = {
  date: "2027-01-01",
  createdAt: "2027-01-01T12:30:00.000Z",
  id: "123e4567-e89b-42d3-a456-426614174000"
};

test("default transaction page size is 25", () => {
  const result = parseTransactionPageQuery({});

  assert.equal(DEFAULT_TRANSACTION_LIMIT, 25);
  assert.equal(result.limit, 25);
  assert.equal(result.cursor, undefined);
});

test("valid page sizes are accepted", () => {
  for (const limit of [1, 10, 25, 50, 100]) {
    assert.equal(
      parseTransactionPageQuery({
        limit: String(limit)
      }).limit,
      limit
    );
  }

  assert.equal(MAX_TRANSACTION_LIMIT, 100);
});

test("invalid and excessive page sizes are rejected", () => {
  for (const limit of [
    "0",
    "-1",
    "101",
    "1000000",
    "1.5",
    "1e2",
    "025",
    "",
    "abc",
    25,
    ["25", "50"]
  ]) {
    assert.throws(() =>
      parseTransactionPageQuery({ limit })
    );
  }
});

test("all supported transaction categories are accepted", () => {
  assert.equal(TRANSACTION_CATEGORIES.length, 13);

  for (const category of TRANSACTION_CATEGORIES) {
    assert.equal(
      parseTransactionPageQuery({ category }).category,
      category
    );
  }
});

test("income and expense filters are accepted", () => {
  for (const type of ["income", "expense"]) {
    assert.equal(
      parseTransactionPageQuery({ type }).type,
      type
    );
  }
});

test("unsupported transaction types and categories are rejected", () => {
  assert.throws(() =>
    parseTransactionPageQuery({ type: "transfer" })
  );

  assert.throws(() =>
    parseTransactionPageQuery({ category: "invalid" })
  );
});

test("valid date ranges and leap days are accepted", () => {
  const result = parseTransactionPageQuery({
    from: "2028-02-29",
    to: "2028-03-01"
  });

  assert.equal(result.from, "2028-02-29");
  assert.equal(result.to, "2028-03-01");

  assert.doesNotThrow(() =>
    parseTransactionPageQuery({
      from: "2027-01-01",
      to: "2027-01-01"
    })
  );
});

test("invalid and reversed date ranges are rejected", () => {
  for (const input of [
    { from: "2027-02-29" },
    { from: "2027-13-01" },
    { from: "2027-01-32" },
    { from: "0000-01-01" },
    { from: "01-01-2027" },
    { from: "2027-01-02", to: "2027-01-01" }
  ]) {
    assert.throws(() =>
      parseTransactionPageQuery(input)
    );
  }
});

test("search queries are normalized and bounded", () => {
  assert.equal(
    parseTransactionPageQuery({
      q: "  Groceries  "
    }).q,
    "Groceries"
  );

  assert.equal(
    parseTransactionPageQuery({ q: "   " }).q,
    undefined
  );

  assert.equal(
    parseTransactionPageQuery({
      q: "x".repeat(100)
    }).q?.length,
    100
  );

  assert.throws(() =>
    parseTransactionPageQuery({
      q: "x".repeat(101)
    })
  );

  assert.throws(() =>
    parseTransactionPageQuery({
      q: "test\u0000value"
    })
  );
});

test("unknown and ambiguous query parameters are rejected", () => {
  for (const input of [
    { userId: cursor.id },
    { page: "2" },
    { q: ["food", "rent"] },
    { type: ["income", "expense"] },
    { q: { contains: "food" } }
  ]) {
    assert.throws(() =>
      parseTransactionPageQuery(input)
    );
  }
});

test("transaction cursors preserve exact pagination positions", () => {
  const encoded = encodeTransactionCursor(cursor);

  assert.match(encoded, /^[A-Za-z0-9_-]+$/);

  assert.deepEqual(
    decodeTransactionCursor(encoded),
    cursor
  );

  assert.deepEqual(
    parseTransactionPageQuery({
      limit: "25",
      cursor: encoded
    }).cursor,
    cursor
  );
});

test("malformed and oversized cursor tokens are rejected", () => {
  for (const token of [
    "",
    "!",
    "invalid",
    "a".repeat(513),
    "Zh"
  ]) {
    assert.throws(() =>
      decodeTransactionCursor(token)
    );
  }
});

test("invalid cursor payloads are rejected", () => {
  for (const value of [
    { ...cursor, date: "2027-02-30" },
    { ...cursor, id: "invalid" },
    { ...cursor, createdAt: "not-a-timestamp" },
    { ...cursor, createdAt: "2027-01-01T12:30:00Z" },
    { ...cursor, userId: cursor.id },
    { date: cursor.date }
  ]) {
    const encoded = Buffer.from(
      JSON.stringify(value),
      "utf8"
    ).toString("base64url");

    assert.throws(() =>
      decodeTransactionCursor(encoded)
    );
  }
});

test("search wildcard characters are treated literally", () => {
  assert.equal(
    escapeTransactionSearch("Groceries"),
    "Groceries"
  );

  assert.equal(
    escapeTransactionSearch("100%"),
    String.raw`100\%`
  );

  assert.equal(
    escapeTransactionSearch("food_item"),
    String.raw`food\_item`
  );

  assert.equal(
    escapeTransactionSearch(String.raw`a\100%_`),
    String.raw`a\\100\%\_`
  );
});

test("multiple valid filters and pagination parameters work together", () => {
  const result = parseTransactionPageQuery({
    limit: "50",
    q: "Rent",
    type: "expense",
    category: "housing",
    from: "2026-12-01",
    to: "2027-01-31",
    cursor: encodeTransactionCursor(cursor)
  });

  assert.deepEqual(result, {
    limit: 50,
    q: "Rent",
    type: "expense",
    category: "housing",
    from: "2026-12-01",
    to: "2027-01-31",
    cursor
  });
});
