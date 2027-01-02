import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes, scryptSync } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import express from "express";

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
  throw new Error("Isolated test database required.");
}

for (const key of url.searchParams.keys()) {
  if (key !== "schema" || url.searchParams.get(key) !== "public") {
    throw new Error("Invalid test database parameter.");
  }
}

process.env.JWT_SECRET = randomBytes(64).toString("hex");
process.env.FINWISE_EMAIL_ENABLED = "0";
process.env.ACCOUNT_CODE_SECRET = "a".repeat(64);

process.env.BREVO_API_KEY =
  "synthetic-integration-test-key-not-real";

process.env.BREVO_SENDER_EMAIL = "sender@example.com";

const { prisma } = await import("../src/db.js");
const { authRouter } = await import("../src/auth.js");
const { apiSecurityHeaders } = await import("../src/security.js");

test("password recovery API and session invalidation", async () => {
  const users: { id: string; email: string }[] = [];

  const realFetch = globalThis.fetch;

  const emails: {
    recipient: string;
    subject: string;
    token: string | undefined;
    textContent: string;
  }[] = [];

  globalThis.fetch = async (input, init) => {
    assert.equal(
      String(input),
      "https://api.brevo.com/v3/smtp/email",
    );

    const body = JSON.parse(String(init?.body));

    const token = body.textContent.match(
      /^[0-9]{8}$/m,
    )?.[0];

    if (body.subject === "FinWise AI - Reset your password") {
      assert.ok(token);
    } else {
      assert.equal(
        body.subject,
        "FinWise AI - Password changed",
      );

      assert.equal(token, undefined);
    }

    emails.push({
      recipient: body.to[0].email,
      subject: body.subject,
      textContent: body.textContent,
      token,
    });

    return new Response(
      JSON.stringify({ messageId: "synthetic-test" }),
      { status: 201 },
    );
  };

  const app = express();

  app.use("/api", apiSecurityHeaders);
  app.use(express.json({ limit: "16kb" }));
  app.use("/api/auth", authRouter);

  const server = app.listen(0, "127.0.0.1");

  try {
    await once(server, "listening");

    const address = server.address();

    assert.ok(address && typeof address !== "string");

    const BASE =
      `http://127.0.0.1:${address.port}/api/auth`;

    async function post(path: string, data: unknown) {
      return realFetch(`${BASE}${path}`, {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
    }

    async function createUser(verified: boolean) {
      const email =
        `recovery-test-${randomUUID()}@example.com`;

      const password = randomBytes(6).toString("hex");

      const response = await post("/register", {
        name: "Recovery Test User",
        email,
        password,
      });

      assert.equal(response.status, 201);

      const result = await response.json();

      users.push({
        id: result.user.id,
        email,
      });

      if (verified) {
        await prisma.user.update({
          where: { id: result.user.id },
          data: { emailVerifiedAt: new Date() },
        });
      }

      return {
        id: result.user.id,
        email,
        password,
      };
    }

    const verifiedUser = await createUser(true);

    const unverifiedUser = await createUser(false);

    // Simulate an existing account created under the old password policy.
    const legacyPassword = randomBytes(64).toString("hex");
    const salt = randomBytes(16);

    const key = scryptSync(legacyPassword, salt, 64, {
      N: 32768,
      r: 8,
      p: 3,
      maxmem: 64 * 1024 * 1024,
    });

    await prisma.user.update({
      where: { id: verifiedUser.id },
      data: {
        passwordHash:
          `scrypt:${salt.toString("hex")}:${key.toString("hex")}`,
      },
    });

    verifiedUser.password = legacyPassword;

    assert.equal(verifiedUser.password.length, 128);

    const oldLogin = await post("/login", {
      email: verifiedUser.email,
      password: verifiedUser.password,
    });

    assert.equal(oldLogin.status, 200);

    const oldSession = await oldLogin.json();

    // Recovery is unavailable when email is disabled.
    const disabled = await post("/password-reset/request", {
      email: verifiedUser.email,
    });

    assert.equal(disabled.status, 503);
    assert.equal(emails.length, 0);

    process.env.FINWISE_EMAIL_ENABLED = "1";

    const invalid = await post("/password-reset/request", {
      email: "invalid-email",
    });

    assert.equal(invalid.status, 400);

    // Unknown and unverified accounts get the same response.
    const unknown = await post("/password-reset/request", {
      email: `unknown-${randomUUID()}@example.com`,
    });

    assert.equal(unknown.status, 202);

    const genericMessage = await unknown.json();

    const unverified = await post("/password-reset/request", {
      email: unverifiedUser.email,
    });

    assert.equal(unverified.status, 202);
    assert.deepEqual(await unverified.json(), genericMessage);

    const request = await post("/password-reset/request", {
      email: verifiedUser.email,
    });

    assert.equal(request.status, 202);
    assert.deepEqual(await request.json(), genericMessage);

    // Wait for the asynchronous email queue.
    for (let i = 0; i < 200 && emails.length === 0; i++) {
      await delay(25);
    }

    assert.equal(emails.length, 1);

    const delivered = emails[0];
    assert.ok(delivered.token);

    assert.equal(delivered.recipient, verifiedUser.email);

    assert.equal(
      delivered.subject,
      "FinWise AI - Reset your password",
    );

    assert.equal(
      JSON.stringify(genericMessage).includes(delivered.token),
      false,
    );

    // Unverified users receive no reset token.
    assert.equal(
      await prisma.accountActionToken.count({
        where: {
          userId: unverifiedUser.id,
          purpose: "PASSWORD_RESET",
        },
      }),
      0,
    );

    const newPassword = randomBytes(6).toString("hex");

    // Reject mismatched passwords.
    const mismatch = await post("/password-reset/confirm", {
      email: verifiedUser.email,
      token: delivered.token,
      newPassword,
      confirmPassword: "Different-42",
    });

    assert.equal(mismatch.status, 400);

    // Reject an invalid recovery token.
    const incorrect = await post("/password-reset/confirm", {
      email: verifiedUser.email,
      token: delivered.token === "00000000" ? "00000001" : "00000000",
      newPassword,
      confirmPassword: newPassword,
    });

    assert.equal(incorrect.status, 400);

    // Recovery must reject passwords that violate the new policy.
    for (const password of [
      "Short12",
      "password1",
      "Abcdef123456789!",
    ]) {
      const rejected = await post("/password-reset/confirm", {
        email: verifiedUser.email,
        token: delivered.token,
        newPassword: password,
        confirmPassword: password,
      });

      assert.equal(rejected.status, 400);
    }

    // Complete the password reset.
    const reset = await post("/password-reset/confirm", {
      email: verifiedUser.email,
      token: delivered.token,
      newPassword,
      confirmPassword: newPassword,
    });

    assert.equal(reset.status, 200);

    const resetResult = await reset.json();

    assert.equal("token" in resetResult, false);

    // A separate security notification must be sent.
    assert.equal(emails.length, 2);

    const notification = emails[1];

    assert.equal(
      notification.recipient,
      verifiedUser.email,
    );

    assert.equal(
      notification.subject,
      "FinWise AI - Password changed",
    );

    assert.equal(notification.token, undefined);

    assert.ok(
      notification.textContent.includes(
        "Previous authenticated sessions have been invalidated",
      ),
    );

    assert.equal(
      notification.textContent.includes(newPassword),
      false,
    );

    assert.equal(
      notification.textContent.includes(verifiedUser.password),
      false,
    );

    assert.equal(
      notification.textContent.includes(delivered.token),
      false,
    );

    // Old authenticated sessions must no longer work.
    const oldProfile = await realFetch(`${BASE}/me`, {
      headers: {
        Authorization: `Bearer ${oldSession.token}`,
      },
      redirect: "error",
    });

    assert.equal(oldProfile.status, 401);

    // Old password must no longer work.
    const rejectedLogin = await post("/login", {
      email: verifiedUser.email,
      password: verifiedUser.password,
    });

    assert.equal(rejectedLogin.status, 401);

    // New password must work.
    const newLogin = await post("/login", {
      email: verifiedUser.email,
      password: newPassword,
    });

    assert.equal(newLogin.status, 200);

    const newSession = await newLogin.json();

    assert.equal(newSession.user.id, verifiedUser.id);

    // Recovery tokens cannot be reused.
    const replay = await post("/password-reset/confirm", {
      email: verifiedUser.email,
      token: delivered.token,
      newPassword,
      confirmPassword: newPassword,
    });

    assert.equal(replay.status, 400);

    // Request rate limiting.
    const limited = await post("/password-reset/request", {
      email: verifiedUser.email,
    });

    assert.equal(limited.status, 429);

  } finally {
    process.env.FINWISE_EMAIL_ENABLED = "0";
process.env.ACCOUNT_CODE_SECRET = "a".repeat(64);

    globalThis.fetch = realFetch;

    server.close();

    try {
      for (const user of users) {
        assert.match(
          user.email,
          /^recovery-test-[a-f0-9-]+@example\.com$/,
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
  }
});
