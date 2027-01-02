import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const url = new URL(process.env.DATABASE_URL ?? "");

const expectedDatabase = process.env.CI === "true"
  ? "/finwise_ci"
  : "/finwise_import_dev";

if (
  !["postgres:", "postgresql:"].includes(url.protocol) ||
  !["127.0.0.1", "localhost"].includes(url.hostname) ||
  !["", "5432"].includes(url.port) ||
  url.pathname !== expectedDatabase
) {
  throw new Error("Account token tests require an isolated database.");
}

for (const key of url.searchParams.keys()) {
  if (key !== "schema" || url.searchParams.get(key) !== "public") {
    throw new Error("Unexpected database connection parameter.");
  }
}

const { prisma } = await import("../src/db.js");

const {
  issueAccountActionToken,
  verifyAccountEmail,
  resetAccountPassword,
  TOKEN_RESEND_COOLDOWN_MS,
} = await import("../src/account-token-store.js");

process.env.ACCOUNT_CODE_SECRET = "a".repeat(64);

const {
  hashVerificationCode,
  MAX_VERIFICATION_ATTEMPTS,
} = await import("../src/verification-codes.js");

const createdUsers: { id: string; email: string }[] = [];

async function createUser(verified = false) {
  const user = await prisma.user.create({
    data: {
      name: "Account Token Test",
      email: `account-token-test-${randomUUID()}@example.com`,
      passwordHash: "synthetic-test-only",
      emailVerifiedAt: verified ? new Date() : null,
    },
    select: {
      id: true,
      email: true,
      authVersion: true,
    },
  });

  createdUsers.push({
    id: user.id,
    email: user.email,
  });

  return user;
}

after(async () => {
  try {
    for (const user of createdUsers) {
      assert.match(
        user.email,
        /^account-token-test-[a-f0-9-]+@example\.com$/,
      );

      await prisma.user.deleteMany({
        where: {
          id: user.id,
          email: user.email,
        },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test("only the token hash is persisted", async () => {
  const user = await createUser();

  const issued = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(issued);

  const stored = await prisma.accountActionToken.findUnique({
    where: {
      userId_purpose: {
        userId: user.id,
        purpose: "EMAIL_VERIFICATION",
      },
    },
  });

  assert.ok(stored);
  assert.equal(stored.tokenHash, hashVerificationCode(issued.token, user));
  assert.notEqual(stored.tokenHash, issued.token);
  assert.equal(stored.email, user.email);
  assert.equal(stored.authVersion, user.authVersion);
  assert.equal(
    stored.expiresAt.getTime(),
    issued.expiresAt.getTime(),
  );
});

test("resend cooldown prevents duplicate token issuance", async () => {
  const user = await createUser();

  const first = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(first);

  const second = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.equal(second, null);
});

test("token replacement invalidates the previous token", async () => {
  const user = await createUser();

  const first = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(first);

  await prisma.accountActionToken.updateMany({
    where: { userId: user.id },
    data: {
      issuedAt: new Date(
        Date.now() - TOKEN_RESEND_COOLDOWN_MS - 1000,
      ),
    },
  });

  const second = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(second);
  assert.notEqual(first.token, second.token);

  assert.equal(
    await verifyAccountEmail(user, first.token),
    false,
  );

  assert.equal(
    await verifyAccountEmail(user, second.token),
    true,
  );
});

test("expired tokens cannot verify an account", async () => {
  const user = await createUser();

  const issued = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(issued);

  await prisma.accountActionToken.updateMany({
    where: { userId: user.id },
    data: {
      expiresAt: new Date(Date.now() - 1000),
    },
  });

  assert.equal(
    await verifyAccountEmail(user, issued.token),
    false,
  );

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  assert.equal(account.emailVerifiedAt, null);
});

test("tokens cannot be used by another account", async () => {
  const owner = await createUser();
  const other = await createUser();

  const issued = await issueAccountActionToken(
    owner,
    "EMAIL_VERIFICATION",
  );

  assert.ok(issued);

  assert.equal(
    await verifyAccountEmail(other, issued.token),
    false,
  );

  assert.equal(
    await verifyAccountEmail(owner, issued.token),
    true,
  );
});

test("authentication version changes invalidate old tokens", async () => {
  const user = await createUser();

  const issued = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(issued);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      authVersion: { increment: 1 },
    },
    select: {
      id: true,
      email: true,
      authVersion: true,
    },
  });

  assert.equal(
    await verifyAccountEmail(user, issued.token),
    false,
  );

  assert.equal(
    await verifyAccountEmail(updated, issued.token),
    false,
  );
});

test("concurrent issuance creates only one valid token", async () => {
  const user = await createUser();

  const results = await Promise.all(
    Array.from({ length: 4 }, () =>
      issueAccountActionToken(user, "EMAIL_VERIFICATION"),
    ),
  );

  assert.equal(
    results.filter((result) => result !== null).length,
    1,
  );

  assert.equal(
    await prisma.accountActionToken.count({
      where: { userId: user.id },
    }),
    1,
  );
});

test("concurrent verification consumes a token exactly once", async () => {
  const user = await createUser();

  const issued = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(issued);

  const results = await Promise.all(
    Array.from({ length: 4 }, () =>
      verifyAccountEmail(user, issued.token),
    ),
  );

  assert.equal(results.filter(Boolean).length, 1);

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  assert.ok(account.emailVerifiedAt);

  assert.equal(
    await prisma.accountActionToken.count({
      where: { userId: user.id },
    }),
    0,
  );

  assert.equal(
    await verifyAccountEmail(user, issued.token),
    false,
  );
});

test("password reset tokens require a verified email", async () => {
  const unverified = await createUser();

  assert.equal(
    await issueAccountActionToken(
      unverified,
      "PASSWORD_RESET",
    ),
    null,
  );

  const verified = await createUser(true);

  const issued = await issueAccountActionToken(
    verified,
    "PASSWORD_RESET",
  );

  assert.ok(issued);

  assert.equal(
    await issueAccountActionToken(
      verified,
      "EMAIL_VERIFICATION",
    ),
    null,
  );
});

test("five failed attempts invalidate a verification code", async () => {
  const user = await createUser();

  const issued = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(issued);
  assert.match(issued.token, /^[0-9]{8}$/);

  const incorrect = issued.token === "00000000"
    ? "00000001"
    : "00000000";

  const attempts = await Promise.all(
    Array.from({ length: 8 }, () =>
      verifyAccountEmail(user, incorrect),
    ),
  );

  assert.equal(attempts.filter(Boolean).length, 0);

  const stored = await prisma.accountActionToken.findUniqueOrThrow({
    where: {
      userId_purpose: {
        userId: user.id,
        purpose: "EMAIL_VERIFICATION",
      },
    },
  });

  assert.equal(
    stored.failedAttempts,
    MAX_VERIFICATION_ATTEMPTS,
  );

  assert.equal(
    await verifyAccountEmail(user, issued.token),
    false,
  );

  // Resending remains subject to the cooldown.
  assert.equal(
    await issueAccountActionToken(user, "EMAIL_VERIFICATION"),
    null,
  );

  // Simulate waiting for the cooldown.
  await prisma.accountActionToken.updateMany({
    where: { userId: user.id },
    data: {
      issuedAt: new Date(
        Date.now() - TOKEN_RESEND_COOLDOWN_MS - 1000,
      ),
    },
  });

  const replacement = await issueAccountActionToken(
    user,
    "EMAIL_VERIFICATION",
  );

  assert.ok(replacement);
  assert.notEqual(replacement.token, issued.token);

  const renewed = await prisma.accountActionToken.findUniqueOrThrow({
    where: {
      userId_purpose: {
        userId: user.id,
        purpose: "EMAIL_VERIFICATION",
      },
    },
  });

  assert.equal(renewed.failedAttempts, 0);

  assert.equal(
    await verifyAccountEmail(user, replacement.token),
    true,
  );
});

const syntheticPasswordHash =
  "scrypt:" + "a".repeat(32) + ":" + "b".repeat(128);

async function testPasswordHash() {
  return syntheticPasswordHash;
}

test("password reset consumes the token and invalidates sessions", async () => {
  const user = await createUser(true);

  const issued = await issueAccountActionToken(
    user,
    "PASSWORD_RESET",
  );

  assert.ok(issued);

  const result = await resetAccountPassword(
    user.email,
    issued.token,
    testPasswordHash,
  );

  assert.deepEqual(result, {
    email: user.email,
  });

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  assert.equal(account.passwordHash, syntheticPasswordHash);
  assert.equal(account.authVersion, user.authVersion + 1);

  assert.equal(
    await prisma.accountActionToken.count({
      where: { userId: user.id },
    }),
    0,
  );

  // A consumed token cannot be used again.
  assert.equal(
    await resetAccountPassword(
      user.email,
      issued.token,
      testPasswordHash,
    ),
    null,
  );
});

test("expired password reset tokens cannot change passwords", async () => {
  const user = await createUser(true);

  const issued = await issueAccountActionToken(
    user,
    "PASSWORD_RESET",
  );

  assert.ok(issued);

  await prisma.accountActionToken.updateMany({
    where: { userId: user.id },
    data: {
      expiresAt: new Date(Date.now() - 1000),
    },
  });

  assert.equal(
    await resetAccountPassword(
      user.email,
      issued.token,
      testPasswordHash,
    ),
    null,
  );

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  assert.equal(account.passwordHash, "synthetic-test-only");
  assert.equal(account.authVersion, user.authVersion);
});

test("malformed tokens do not trigger password hashing", async () => {
  let calls = 0;

  for (const value of [
    null,
    undefined,
    "",
    "invalid-token",
    "1234567",
  ]) {
    assert.equal(
      await resetAccountPassword("invalid@example.com", value, async () => {
        calls++;
        return syntheticPasswordHash;
      }),
      null,
    );
  }

  assert.equal(calls, 0);
});

test("authentication changes invalidate password reset tokens", async () => {
  const user = await createUser(true);

  const issued = await issueAccountActionToken(
    user,
    "PASSWORD_RESET",
  );

  assert.ok(issued);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      authVersion: { increment: 1 },
    },
  });

  assert.equal(
    await resetAccountPassword(
      user.email,
      issued.token,
      testPasswordHash,
    ),
    null,
  );

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  assert.equal(account.passwordHash, "synthetic-test-only");
});

test("concurrent password resets succeed exactly once", async () => {
  const user = await createUser(true);

  const issued = await issueAccountActionToken(
    user,
    "PASSWORD_RESET",
  );

  assert.ok(issued);

  const results = await Promise.all(
    Array.from({ length: 4 }, () =>
      resetAccountPassword(
        user.email,
        issued.token,
        testPasswordHash,
      ),
    ),
  );

  assert.equal(
    results.filter((result) => result !== null).length,
    1,
  );

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  assert.equal(account.authVersion, user.authVersion + 1);
  assert.equal(account.passwordHash, syntheticPasswordHash);

  assert.equal(
    await prisma.accountActionToken.count({
      where: { userId: user.id },
    }),
    0,
  );
});

test("password reset rechecks token validity after hashing", async () => {
  const user = await createUser(true);

  const issued = await issueAccountActionToken(
    user,
    "PASSWORD_RESET",
  );

  assert.ok(issued);

  const result = await resetAccountPassword(
    user.email,
    issued.token,
    async () => {
      // Simulate a concurrent security change while
      // the new password is being hashed.
      await prisma.user.update({
        where: { id: user.id },
        data: {
          authVersion: { increment: 1 },
        },
      });

      return syntheticPasswordHash;
    },
  );

  assert.equal(result, null);

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  assert.equal(account.passwordHash, "synthetic-test-only");
  assert.equal(account.authVersion, user.authVersion + 1);
});

test("password recovery locks after five incorrect codes", async () => {
  const user = await createUser(true);

  const issued = await issueAccountActionToken(
    user,
    "PASSWORD_RESET",
  );

  assert.ok(issued);
  assert.match(issued.token, /^[0-9]{8}$/);

  const incorrect = issued.token === "00000000"
    ? "00000001"
    : "00000000";

  let hashingCalls = 0;

  const results = await Promise.all(
    Array.from({ length: 8 }, () =>
      resetAccountPassword(
        user.email,
        incorrect,
        async () => {
          hashingCalls++;
          return syntheticPasswordHash;
        },
      ),
    ),
  );

  assert.equal(results.filter(Boolean).length, 0);
  assert.equal(hashingCalls, 0);

  const stored = await prisma.accountActionToken.findUniqueOrThrow({
    where: {
      userId_purpose: {
        userId: user.id,
        purpose: "PASSWORD_RESET",
      },
    },
  });

  assert.equal(stored.failedAttempts, 5);

  // The correct code must also be rejected once locked.
  assert.equal(
    await resetAccountPassword(
      user.email,
      issued.token,
      testPasswordHash,
    ),
    null,
  );

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  assert.equal(account.passwordHash, "synthetic-test-only");
  assert.equal(account.authVersion, user.authVersion);
});
