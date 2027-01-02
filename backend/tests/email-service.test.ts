import test from "node:test";
import assert from "node:assert/strict";

import {
  loadEmailConfig,
  buildAccountEmail,
  sendAccountActionEmail,
  sendPasswordChangedEmail,
} from "../src/email-service.js";



const config = {
  apiKey: "synthetic-test-key-not-a-real-api-credential",
  senderEmail: "sender@example.com",
};

const recipient = "recipient@example.com";

test("email delivery is disabled by default", () => {
  assert.equal(loadEmailConfig({}), null);

  assert.equal(
    loadEmailConfig({
      FINWISE_EMAIL_ENABLED: "0",
      BREVO_API_KEY: config.apiKey,
      BREVO_SENDER_EMAIL: config.senderEmail,
    }),
    null,
  );
});

test("enabled email requires valid credentials", () => {
  assert.throws(
    () => loadEmailConfig({
      FINWISE_EMAIL_ENABLED: "1",
    }),
    /Invalid email service configuration/,
  );

  assert.throws(
    () => loadEmailConfig({
      FINWISE_EMAIL_ENABLED: "1",
      BREVO_API_KEY: config.apiKey,
      BREVO_SENDER_EMAIL: "invalid-email",
    }),
    /Invalid email service configuration/,
  );
});

test("valid email configuration is accepted", () => {
  assert.deepEqual(
    loadEmailConfig({
      FINWISE_EMAIL_ENABLED: "1",
      BREVO_API_KEY: config.apiKey,
      BREVO_SENDER_EMAIL: config.senderEmail,
    }),
    config,
  );
});

test("verification email contains the correct instructions", () => {
  const token = "01234567";

  const message = buildAccountEmail(
    "EMAIL_VERIFICATION",
    token,
  );

  assert.equal(
    message.subject,
    "FinWise AI - Verify your email",
  );

  assert.ok(message.textContent.includes(token));
  assert.ok(message.textContent.includes("10 minutes"));
  assert.ok(message.textContent.includes("account settings"));
});

test("password reset email contains the correct instructions", () => {
  const token = "01234567";

  const message = buildAccountEmail(
    "PASSWORD_RESET",
    token,
  );

  assert.equal(
    message.subject,
    "FinWise AI - Reset your password",
  );

  assert.ok(message.textContent.includes(token));
  assert.ok(message.textContent.includes("10 minutes"));
  assert.ok(message.textContent.includes("Forgot password"));
});

test("malformed account tokens are rejected", () => {
  assert.throws(
    () => buildAccountEmail(
      "EMAIL_VERIFICATION",
      "invalid-token",
    ),
    /Invalid account action token/,
  );
});

test("successful delivery uses the expected Brevo request", async () => {
  const token = "01234567";

  let calls = 0;

  const transport: typeof fetch = async (input, init) => {
    calls++;

    assert.equal(
      String(input),
      "https://api.brevo.com/v3/smtp/email",
    );

    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    assert.ok(init?.signal);

    const headers = new Headers(init?.headers);

    assert.equal(
      headers.get("api-key"),
      config.apiKey,
    );

    assert.equal(
      headers.get("content-type"),
      "application/json",
    );

    const body = JSON.parse(String(init?.body));

    assert.deepEqual(body.sender, {
      name: "FinWise AI",
      email: config.senderEmail,
    });

    assert.deepEqual(body.to, [{ email: recipient }]);
    assert.ok(body.textContent.includes(token));

    assert.ok(
      !JSON.stringify(body).includes(config.apiKey),
    );

    return new Response(
      JSON.stringify({ messageId: "synthetic-test" }),
      { status: 201 },
    );
  };

  const result = await sendAccountActionEmail(
    config,
    recipient,
    "EMAIL_VERIFICATION",
    token,
    transport,
  );

  assert.deepEqual(result, { accepted: true });
  assert.equal(calls, 1);
});

test("provider failures return sanitized results", async () => {
  const token = "01234567";

  for (const status of [400, 401, 403, 429, 500, 503]) {
    const transport: typeof fetch = async () =>
      new Response("Private provider details", { status });

    const result = await sendAccountActionEmail(
      config,
      recipient,
      "PASSWORD_RESET",
      token,
      transport,
    );

    assert.deepEqual(result, {
      accepted: false,
      reason: "provider_error",
      status,
    });
  }
});

test("network failures do not expose internal errors", async () => {
  const token = "01234567";

  const transport: typeof fetch = async () => {
    throw new Error("Sensitive diagnostic information");
  };

  const result = await sendAccountActionEmail(
    config,
    recipient,
    "PASSWORD_RESET",
    token,
    transport,
  );

  assert.deepEqual(result, {
    accepted: false,
    reason: "connection_error",
  });
});

test("invalid recipients never trigger an email request", async () => {
  const token = "01234567";

  let called = false;

  const transport: typeof fetch = async () => {
    called = true;
    return new Response(null, { status: 201 });
  };

  await assert.rejects(
    sendAccountActionEmail(
      config,
      "invalid-recipient",
      "PASSWORD_RESET",
      token,
      transport,
    ),
    /Invalid email recipient/,
  );

  assert.equal(called, false);
});

test("password change notification contains no credentials", async () => {
  const transport: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body));

    assert.equal(
      body.subject,
      "FinWise AI - Password changed",
    );

    assert.deepEqual(body.to, [{ email: recipient }]);

    assert.ok(
      body.textContent.includes("successfully reset"),
    );

    assert.equal(
      body.textContent.includes(config.apiKey),
      false,
    );

    assert.equal(
      /^[0-9]{8}$/m.test(body.textContent),
      false,
    );

    return new Response(null, { status: 201 });
  };

  const result = await sendPasswordChangedEmail(
    config,
    recipient,
    transport,
  );

  assert.deepEqual(result, { accepted: true });
});

test("notification provider failures are sanitized", async () => {
  const transport: typeof fetch = async () =>
    new Response("Private provider details", {
      status: 503,
    });

  const result = await sendPasswordChangedEmail(
    config,
    recipient,
    transport,
  );

  assert.deepEqual(result, {
    accepted: false,
    reason: "provider_error",
    status: 503,
  });
});

test("email requests share one delivery budget", async () => {
  const { createEmailBudget } =
    await import("../src/email-budget.js");

  const budget = createEmailBudget();

  for (let i = 0; i < 149; i++) {
    assert.equal(budget.reserve("EMAIL_VERIFICATION"), true);
  }

  let calls = 0;

  const transport: typeof fetch = async () => {
    calls++;
    return new Response(null, { status: 201 });
  };

  const token = "01234567";

  assert.deepEqual(
    await sendAccountActionEmail(
      config,
      recipient,
      "EMAIL_VERIFICATION",
      token,
      transport,
      budget,
    ),
    { accepted: true },
  );

  assert.deepEqual(
    await sendAccountActionEmail(
      config,
      recipient,
      "EMAIL_VERIFICATION",
      token,
      transport,
      budget,
    ),
    {
      accepted: false,
      reason: "quota_exhausted",
    },
  );

  assert.equal(calls, 1);

  for (let i = 0; i < 48; i++) {
    assert.equal(budget.reserve("PASSWORD_RESET"), true);
  }

  assert.deepEqual(
    await sendAccountActionEmail(
      config,
      recipient,
      "PASSWORD_RESET",
      token,
      transport,
      budget,
    ),
    { accepted: true },
  );

  assert.deepEqual(
    await sendPasswordChangedEmail(
      config,
      recipient,
      transport,
      budget,
    ),
    { accepted: true },
  );

  assert.deepEqual(
    await sendPasswordChangedEmail(
      config,
      recipient,
      transport,
      budget,
    ),
    {
      accepted: false,
      reason: "quota_exhausted",
    },
  );

  assert.equal(calls, 3);
});

test("failed provider requests still consume delivery capacity", async () => {
  const { createEmailBudget } =
    await import("../src/email-budget.js");

  const budget = createEmailBudget();

  for (let i = 0; i < 199; i++) {
    assert.equal(budget.reserve("PASSWORD_RESET"), true);
  }

  let calls = 0;

  const transport: typeof fetch = async () => {
    calls++;
    return new Response(null, { status: 503 });
  };

  const first = await sendPasswordChangedEmail(
    config,
    recipient,
    transport,
    budget,
  );

  assert.deepEqual(first, {
    accepted: false,
    reason: "provider_error",
    status: 503,
  });

  const second = await sendPasswordChangedEmail(
    config,
    recipient,
    transport,
    budget,
  );

  assert.deepEqual(second, {
    accepted: false,
    reason: "quota_exhausted",
  });

  assert.equal(calls, 1);
});
