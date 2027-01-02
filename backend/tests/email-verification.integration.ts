import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { once } from "node:events";
import express from "express";
import jwt from "jsonwebtoken";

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
process.env.ACCOUNT_CODE_SECRET = "a".repeat(64);
process.env.FINWISE_EMAIL_ENABLED = "0";
process.env.BREVO_API_KEY =
  "synthetic-integration-test-key-not-real";
process.env.BREVO_SENDER_EMAIL = "sender@example.com";

const { prisma } = await import("../src/db.js");
const { authRouter } = await import("../src/auth.js");
const { apiSecurityHeaders } = await import("../src/security.js");

test("email verification authentication, delivery and replay protection", async () => {
  const users: { id: string; email: string }[] = [];

  const realFetch = globalThis.fetch;

  let outboundCalls = 0;
  let deliveredToken: string | undefined;
  let deliveredRecipient: string | undefined;
  let providerStatus = 201;

  globalThis.fetch = async (input, init) => {
    assert.equal(
      String(input),
      "https://api.brevo.com/v3/smtp/email",
    );

    outboundCalls++;

    const body = JSON.parse(String(init?.body));

    deliveredRecipient = body.to[0].email;

    deliveredToken = body.textContent.match(
      /^[0-9]{8}$/m,
    )?.[0];

    assert.ok(deliveredToken);

    return new Response(
      JSON.stringify({
        messageId: "synthetic",
        internalDetails: "Private provider information",
      }),
      { status: providerStatus },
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

    const base =
      `http://127.0.0.1:${address.port}/api/auth/email-verification`;

    async function createUser() {
      const user = await prisma.user.create({
        data: {
          name: "Verification API Test",
          email: `verification-api-test-${randomUUID()}@example.com`,
          passwordHash: "synthetic-test-only",
        },
      });

      users.push({
        id: user.id,
        email: user.email,
      });

      const token = jwt.sign(
        { authVersion: user.authVersion },
        process.env.JWT_SECRET!,
        {
          algorithm: "HS256",
          subject: user.id,
          issuer: "finwise-ai",
          audience: "finwise-api",
          expiresIn: "1h",
        },
      );

      return { ...user, token };
    }

    async function api(
      path: string,
      status: number,
      token?: string,
      body?: unknown,
    ) {
      const response = await realFetch(
        `${base}${path}`,
        {
          method: body === undefined ? "GET" : "POST",
          redirect: "error",
          signal: AbortSignal.timeout(15000),
          headers: {
            ...(token
              ? { Authorization: `Bearer ${token}` }
              : {}),
            ...(body !== undefined
              ? { "Content-Type": "application/json" }
              : {}),
          },
          ...(body !== undefined
            ? { body: JSON.stringify(body) }
            : {}),
        },
      );

      assert.equal(response.status, status);
      assert.equal(response.headers.get("cache-control"), "no-store");

      return response.json();
    }

    const owner = await createUser();
    const other = await createUser();

    // Anonymous requests must fail.
    await api("/status", 401);
    await api("/request", 401, undefined, {});
    await api("/confirm", 401, undefined, {
      token: "invalid",
    });

    // A new account is unverified.
    assert.deepEqual(
      await api("/status", 200, owner.token),
      {
        verified: false,
        deliveryAvailable: false,
      },
    );

    // Email delivery is disabled by default.
    await api("/request", 503, owner.token, {});
    assert.equal(outboundCalls, 0);

    process.env.FINWISE_EMAIL_ENABLED = "1";

    assert.deepEqual(
      await api("/status", 200, owner.token),
      {
        verified: false,
        deliveryAvailable: true,
      },
    );

    // Clients cannot choose a different recipient.
    await api("/request", 400, owner.token, {
      email: other.email,
    });

    assert.equal(outboundCalls, 0);

    // Successful issuance and simulated delivery.
    const sent = await api(
      "/request",
      202,
      owner.token,
      {},
    );

    assert.equal(outboundCalls, 1);
    assert.equal(deliveredRecipient, owner.email);
    assert.ok(deliveredToken);

    const verificationCode = deliveredToken;

    assert.deepEqual(Object.keys(sent), ["message"]);

    assert.ok(
      !JSON.stringify(sent).includes(verificationCode),
    );

    // Immediate resends are rejected.
    await api("/request", 429, owner.token, {});
    assert.equal(outboundCalls, 1);

    // Another account cannot use the code.
    await api("/confirm", 400, other.token, {
      token: verificationCode,
    });

    // Invalid input must fail.
    await api("/confirm", 400, owner.token, {
      token: "invalid",
    });

    // The account owner can verify successfully.
    assert.deepEqual(
      await api("/confirm", 200, owner.token, {
        token: verificationCode,
      }),
      { verified: true },
    );

    assert.deepEqual(
      await api("/status", 200, owner.token),
      {
        verified: true,
        deliveryAvailable: true,
      },
    );

    // A consumed code cannot be reused.
    await api("/confirm", 400, owner.token, {
      token: verificationCode,
    });

    // Verified accounts cannot request another code.
    await api("/request", 409, owner.token, {});

    // Account request rate limiting.
    await api("/request", 429, owner.token, {});

    // Provider errors must not reveal internal details.
    providerStatus = 429;

    const failure = await api(
      "/request",
      503,
      other.token,
      {},
    );

    assert.equal(outboundCalls, 2);

    assert.deepEqual(Object.keys(failure), ["error"]);

    assert.ok(
      !JSON.stringify(failure).includes(
        "Private provider information",
      ),
    );

    const verifiedOwner = await prisma.user.findUniqueOrThrow({
      where: { id: owner.id },
    });

    const unverifiedOther = await prisma.user.findUniqueOrThrow({
      where: { id: other.id },
    });

    assert.ok(verifiedOwner.emailVerifiedAt);
    assert.equal(unverifiedOther.emailVerifiedAt, null);

  } finally {
    globalThis.fetch = realFetch;

    process.env.FINWISE_EMAIL_ENABLED = "0";

    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      for (const user of users) {
        assert.match(
          user.email,
          /^verification-api-test-[a-f0-9-]+@example\.com$/,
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
