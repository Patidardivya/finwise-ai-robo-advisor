import test from "node:test";
import assert from "node:assert/strict";

import {
  newPasswordError,
  isExistingPasswordValid,
  passwordLength,
  MIN_NEW_PASSWORD_LENGTH,
  MAX_NEW_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
} from "../src/password-policy.js";

test("new passwords require at least eight characters", () => {
  assert.equal(MIN_NEW_PASSWORD_LENGTH, 8);
  assert.ok(newPasswordError("Abc1234"));
  assert.equal(newPasswordError("River7AM"), null);
});

test("new passwords allow a maximum of 15 characters", () => {
  assert.equal(MAX_NEW_PASSWORD_LENGTH, 15);
  assert.equal(newPasswordError("River stone 7AM"), null);
  assert.ok(newPasswordError("River stone 7AM!"));
});

test("passwords with spaces are supported", () => {
  assert.equal(newPasswordError("green rivers"), null);
});

test("obvious weak passwords are rejected", () => {
  for (const password of [
    "password",
    "PASSWORD123",
    "12345678",
    "qwerty123",
    "admin123",
    "a".repeat(10),
    " ".repeat(10),
  ]) {
    assert.ok(newPasswordError(password));
  }
});

test("passwords do not require arbitrary composition rules", () => {
  assert.equal(newPasswordError("quietmountain"), null);
});

test("existing longer and shorter passwords remain compatible", () => {
  assert.equal(MAX_PASSWORD_LENGTH, 128);

  for (const password of [
    "Legacy12",
    "old password",
    "abc",
    "a".repeat(128),
  ]) {
    assert.equal(isExistingPasswordValid(password), true);
  }

  assert.equal(isExistingPasswordValid(""), false);
  assert.equal(isExistingPasswordValid("a".repeat(129)), false);
});

test("Unicode password length counts code points", () => {
  const password = "\u{1F642}".repeat(14) + "A";

  assert.equal(passwordLength(password), 15);
  assert.equal(newPasswordError(password), null);
  assert.ok(newPasswordError(password + "B"));
});
