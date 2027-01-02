import test from "node:test";
import assert from "node:assert/strict";

import {
  createEmailBudget,
  EMAIL_WINDOW_MS,
  MAX_EMAIL_DELIVERIES,
  MAX_VERIFICATION_DELIVERIES,
} from "../src/email-budget.js";

test("verification cannot consume the entire email budget", () => {
  const budget = createEmailBudget();

  for (let i = 0; i < MAX_VERIFICATION_DELIVERIES; i++) {
    assert.equal(budget.reserve("EMAIL_VERIFICATION"), true);
  }

  assert.equal(budget.reserve("EMAIL_VERIFICATION"), false);
  assert.equal(budget.reserve("PASSWORD_RESET"), true);
  assert.equal(budget.reserve("PASSWORD_CHANGED"), true);
});

test("all email types share the global delivery limit", () => {
  const budget = createEmailBudget();

  for (let i = 0; i < MAX_EMAIL_DELIVERIES; i++) {
    assert.equal(
      budget.reserve(
        i % 2 === 0 ? "PASSWORD_RESET" : "PASSWORD_CHANGED",
      ),
      true,
    );
  }

  assert.equal(budget.reserve("PASSWORD_RESET"), false);
  assert.equal(budget.reserve("PASSWORD_CHANGED"), false);
  assert.equal(budget.reserve("EMAIL_VERIFICATION"), false);
});

test("expired delivery reservations release capacity", () => {
  let time = 1000;

  const budget = createEmailBudget(() => time);

  for (let i = 0; i < MAX_EMAIL_DELIVERIES; i++) {
    assert.equal(budget.reserve("PASSWORD_RESET"), true);
  }

  time += EMAIL_WINDOW_MS - 1;

  assert.equal(budget.reserve("PASSWORD_RESET"), false);

  time += 1;

  assert.equal(budget.reserve("PASSWORD_RESET"), true);
});

test("blocked reservations do not consume remaining capacity", () => {
  const budget = createEmailBudget();

  for (let i = 0; i < MAX_VERIFICATION_DELIVERIES; i++) {
    assert.equal(budget.reserve("EMAIL_VERIFICATION"), true);
  }

  for (let i = 0; i < 100; i++) {
    assert.equal(budget.reserve("EMAIL_VERIFICATION"), false);
  }

  for (
    let i = MAX_VERIFICATION_DELIVERIES;
    i < MAX_EMAIL_DELIVERIES;
    i++
  ) {
    assert.equal(budget.reserve("PASSWORD_RESET"), true);
  }

  assert.equal(budget.reserve("PASSWORD_RESET"), false);
});
