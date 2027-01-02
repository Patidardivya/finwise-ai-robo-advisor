import test from "node:test";
import assert from "node:assert/strict";

import {
  createVerificationCode,
  createPasswordResetCode,
  hashVerificationCode,
  hashPasswordResetCode,
  isVerificationCode,
  verificationHashesMatch,
  loadVerificationCodeSecret,
  VERIFICATION_CODE_TTL_MS,
  PASSWORD_RESET_CODE_TTL_MS,
  MAX_VERIFICATION_ATTEMPTS,
  MAX_PASSWORD_RESET_ATTEMPTS,
} from "../src/verification-codes.js";

const identity = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "test@example.com",
  authVersion: 0,
};

const secret = "a".repeat(64);

test("email verification generates an eight-digit code", () => {
  const result = createVerificationCode(
    identity,
    new Date(),
    secret,
  );

  assert.match(result.token, /^[0-9]{8}$/);
  assert.match(result.tokenHash, /^[a-f0-9]{64}$/);
});

test("password recovery generates an eight-digit code", () => {
  const result = createPasswordResetCode(
    identity,
    new Date(),
    secret,
  );

  assert.match(result.token, /^[0-9]{8}$/);
  assert.match(result.tokenHash, /^[a-f0-9]{64}$/);

  assert.equal(
    result.tokenHash,
    hashPasswordResetCode(result.token, identity, secret),
  );
});

test("both code types expire after ten minutes", () => {
  const now = new Date("2027-01-02T00:00:00.000Z");

  for (const result of [
    createVerificationCode(identity, now, secret),
    createPasswordResetCode(identity, now, secret),
  ]) {
    assert.equal(
      result.expiresAt.getTime() - now.getTime(),
      600000,
    );
  }

  assert.equal(VERIFICATION_CODE_TTL_MS, 600000);
  assert.equal(PASSWORD_RESET_CODE_TTL_MS, 600000);
});

test("email and recovery codes use separate hash domains", () => {
  const code = "01234567";

  assert.notEqual(
    hashVerificationCode(code, identity, secret),
    hashPasswordResetCode(code, identity, secret),
  );
});

test("recovery hashes are bound to account identity", () => {
  const code = "01234567";
  const original = hashPasswordResetCode(code, identity, secret);

  for (const changed of [
    { ...identity, id: "different-account" },
    { ...identity, email: "other@example.com" },
    { ...identity, authVersion: 1 },
  ]) {
    assert.notEqual(
      hashPasswordResetCode(code, changed, secret),
      original,
    );
  }
});

test("different secrets produce different recovery hashes", () => {
  const code = "01234567";

  assert.notEqual(
    hashPasswordResetCode(code, identity, secret),
    hashPasswordResetCode(code, identity, "b".repeat(64)),
  );
});

test("only eight-digit string codes are accepted", () => {
  assert.equal(isVerificationCode("01234567"), true);
  assert.equal(isVerificationCode("00000000"), true);

  for (const value of [
    null,
    undefined,
    12345678,
    "",
    "1234567",
    "123456789",
    "abcdefgh",
    "12345678\n",
  ]) {
    assert.equal(isVerificationCode(value), false);
    assert.equal(hashPasswordResetCode(value, identity, secret), null);
  }
});

test("code hash comparison rejects invalid hashes", () => {
  assert.equal(
    verificationHashesMatch("a".repeat(64), "a".repeat(64)),
    true,
  );

  assert.equal(
    verificationHashesMatch("a".repeat(64), "b".repeat(64)),
    false,
  );

  assert.equal(
    verificationHashesMatch("invalid", "invalid"),
    false,
  );
});

test("verification secrets and attempt limits are validated", () => {
  assert.equal(
    loadVerificationCodeSecret({
      ACCOUNT_CODE_SECRET: secret,
    }),
    secret,
  );

  assert.throws(() => loadVerificationCodeSecret({}));

  assert.throws(() =>
    loadVerificationCodeSecret({
      ACCOUNT_CODE_SECRET: "invalid",
    }),
  );

  assert.equal(MAX_VERIFICATION_ATTEMPTS, 5);
  assert.equal(MAX_PASSWORD_RESET_ATTEMPTS, 5);
});
