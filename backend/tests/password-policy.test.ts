import test from "node:test";
import assert from "node:assert/strict";

import {
  newPasswordError,
  isExistingPasswordValid,
  passwordLength,
  MIN_NEW_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
} from "../src/password-policy.js";

test("new passwords require at least 15 characters", () => {
  assert.equal(MIN_NEW_PASSWORD_LENGTH, 15);

  assert.ok(newPasswordError("abcde123456789"));

  assert.equal(
    newPasswordError("River stone 7AM"),
    null,
  );
});

test("passwords support up to 128 characters", () => {
  const password = "abcde".repeat(25) + "xyz";

  assert.equal(password.length, 128);
  assert.equal(MAX_PASSWORD_LENGTH, 128);
  assert.equal(newPasswordError(password), null);
  assert.ok(newPasswordError(password + "a"));
});

test("passphrases with spaces are supported", () => {
  assert.equal(
    newPasswordError("green rivers meet quiet mountains"),
    null,
  );
});

test("obvious weak passwords are rejected", () => {
  for (const password of [
    "passwordpassword",
    "PASSWORDPASSWORD",
    "123456789012345",
    "FinWiseAIPassword",
    "a".repeat(20),
    " ".repeat(20),
  ]) {
    assert.ok(newPasswordError(password));
  }
});

test("passwords do not require arbitrary composition rules", () => {
  assert.equal(
    newPasswordError("quietmountainriver"),
    null,
  );
});

test("existing shorter passwords remain compatible", () => {
  for (const value of [
    "Legacy12",
    "old password",
    "abc",
  ]) {
    assert.equal(isExistingPasswordValid(value), true);
  }

  assert.equal(isExistingPasswordValid(""), false);

  assert.equal(
    isExistingPasswordValid("x".repeat(129)),
    false,
  );
});

test("Unicode password length counts code points", () => {
  const password = "\u{1F642}".repeat(14) + "A";

  assert.equal(passwordLength(password), 15);
  assert.equal(newPasswordError(password), null);
});
