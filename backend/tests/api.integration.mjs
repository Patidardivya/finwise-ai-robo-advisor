import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";

const BASE = "http://127.0.0.1:4000/api";

async function api(path, {
  method = "GET",
  token,
  body,
  status = 200
} = {}) {
  const headers = {
    Accept: "application/json"
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    redirect: "error",
    body: body === undefined
      ? undefined
      : JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });

  assert.equal(
    response.status,
    status,
    `${method} ${path}: expected ${status}, received ${response.status}`
  );

  if (status === 204) return null;

  return response.json();
}

function randomPassword() {
  return `Test-${randomBytes(12).toString("hex")}`;
}

async function deleteTestAccount(account) {
  if (account.deleted) return;

  assert.match(
    account.email,
    /^integration-[a-f0-9-]+@example\.com$/
  );

  const profile = await api("/auth/me", {
    token: account.token
  });

  assert.equal(profile.user.id, account.id);
  assert.equal(profile.user.email, account.email);

  await api("/auth/delete-account", {
    method: "POST",
    token: account.token,
    body: {
      currentPassword: account.password,
      confirmation: "DELETE"
    },
    status: 204
  });

  account.deleted = true;
}

async function createTestAccount(t, password = randomPassword()) {
  const email = `integration-${randomUUID()}@example.com`;

  const registered = await api("/auth/register", {
    method: "POST",
    body: {
      name: "FinWise Integration Test",
      email,
      password
    },
    status: 201
  });

  const login = await api("/auth/login", {
    method: "POST",
    body: { email, password }
  });

  assert.equal(login.user.id, registered.user.id);

  const account = {
    id: login.user.id,
    email,
    password,
    token: login.token,
    deleted: false
  };

  t.after(async () => {
    await deleteTestAccount(account);
  });

  return account;
}

test("FinWise full-stack integration and account isolation", {
  skip: process.env.FINWISE_RUN_INTEGRATION !== "1",
  timeout: 120000
}, async (t) => {

  // Service health

  assert.equal((await api("/health")).status, "ok");
  assert.equal((await api("/health/db")).database, "connected");
  assert.equal((await api("/health/ai")).aiService, "connected");

  t.diagnostic("Service health checks passed");

  // Authentication

  const a = await createTestAccount(t);
  const b = await createTestAccount(t, randomBytes(64).toString("hex"));

  assert.notEqual(a.id, b.id);

  await api("/auth/me", { status: 401 });

  await api("/finance/snapshot", { status: 401 });

  // Password policy regression tests

  for (const length of [14, 129]) {
    await api("/auth/register", {
      method: "POST",
      body: {
        name: "Password Policy Test",
        email: `integration-${randomUUID()}@example.com`,
        password: "x".repeat(length)
      },
      status: 400
    });
  }

  const previousPassword = a.password;
  const previousToken = a.token;

  await api("/auth/change-password", {
    method: "POST",
    token: a.token,
    body: {
      currentPassword: a.password,
      newPassword: "x".repeat(14)
    },
    status: 400
  });

  const newPassword = `New-${randomBytes(5).toString("hex")}x`;

  assert.equal(newPassword.length, 15);

  await api("/auth/change-password", {
    method: "POST",
    token: a.token,
    body: {
      currentPassword: a.password,
      newPassword
    },
    status: 204
  });

  a.password = newPassword;

  const login = await api("/auth/login", {
    method: "POST",
    body: {
      email: a.email,
      password: newPassword
    }
  });

  a.token = login.token;

  assert.equal(login.user.id, a.id);

  await api("/auth/me", {
    token: previousToken,
    status: 401
  });

  await api("/auth/login", {
    method: "POST",
    body: {
      email: a.email,
      password: previousPassword
    },
    status: 401
  });

  t.diagnostic("Password policy and session invalidation checks passed");

  t.diagnostic("Authentication checks passed");

  // Transactions

  const transactionBody = {
    description: "Integration test salary",
    amountPaise: 500000,
    currency: "INR",
    type: "income",
    category: "salary",
    date: "2026-01-01"
  };

  const transaction = await api("/finance/transactions", {
    method: "POST",
    token: a.token,
    body: transactionBody,
    status: 201
  });

  assert.equal(transaction.amountPaise, 500000);

  await api(`/finance/transactions/${transaction.id}`, {
    method: "PUT",
    token: b.token,
    body: transactionBody,
    status: 404
  });

  await api(`/finance/transactions/${transaction.id}`, {
    method: "DELETE",
    token: b.token,
    status: 404
  });

  t.diagnostic("Transaction ownership checks passed");

  // Budgets and savings goals

  const budget = await api("/finance/budgets", {
    method: "POST",
    token: a.token,
    body: {
      category: "groceries",
      limitPaise: 200000,
      currency: "INR"
    },
    status: 201
  });

  assert.equal(budget.limitPaise, 200000);

  const goal = await api("/finance/goals", {
    method: "POST",
    token: a.token,
    body: {
      name: "Integration Test Goal",
      targetAmountPaise: 1000000,
      savedAmountPaise: 0,
      targetDate: "2030-01-01",
      currency: "INR"
    },
    status: 201
  });

  const contribution = {
    amountPaise: 100000,
    currency: "INR",
    date: "2026-01-01"
  };

  await api(`/finance/goals/${goal.id}/contributions`, {
    method: "POST",
    token: a.token,
    body: contribution,
    status: 201
  });

  await api(`/finance/goals/${goal.id}/contributions`, {
    method: "POST",
    token: b.token,
    body: contribution,
    status: 404
  });

  const snapshotA = await api("/finance/snapshot", {
    token: a.token
  });

  assert.equal(snapshotA.transactions.length, 1);
  assert.equal(snapshotA.budgets.length, 1);
  assert.equal(snapshotA.goals[0].savedAmountPaise, 100000);

  const snapshotB = await api("/finance/snapshot", {
    token: b.token
  });

  assert.deepEqual(snapshotB.transactions, []);
  assert.deepEqual(snapshotB.budgets, []);
  assert.deepEqual(snapshotB.goals, []);

  t.diagnostic("Financial records and isolation checks passed");

  // Risk profiling and portfolio

  const risk = await api("/risk/assess", {
    method: "POST",
    token: a.token,
    body: {
      questionnaireVersion: 1,
      answers: {
        lossReaction: 2,
        volatilityComfort: 2,
        uncertaintyComfort: 2,
        investmentHorizon: 2,
        emergencySavings: 2,
        incomeStability: 1
      }
    },
    status: 201
  });

  assert.equal(risk.assessment.riskLevel, "MODERATE");

  const portfolio = await api("/portfolio/generate", {
    method: "POST",
    token: a.token,
    status: 201
  });

  assert.equal(portfolio.portfolio.totalAllocation, 100);

  assert.equal(
    portfolio.portfolio.riskAssessmentId,
    risk.assessment.id
  );

  const profileB = await api("/risk/profile", {
    token: b.token
  });

  const portfolioB = await api("/portfolio/latest", {
    token: b.token
  });

  assert.equal(profileB.assessment, null);
  assert.equal(portfolioB.portfolio, null);

  t.diagnostic("Risk and portfolio isolation checks passed");

  // Settings

  await api("/settings", {
    method: "PATCH",
    token: a.token,
    body: {
      theme: "dark",
      notifications: {
        budgetAlerts: true
      }
    }
  });

  const settingsA = await api("/settings", {
    token: a.token
  });

  const settingsB = await api("/settings", {
    token: b.token
  });

  assert.equal(settingsA.theme, "dark");
  assert.equal(settingsA.notifications.budgetAlerts, true);

  assert.equal(settingsB.theme, "system");
  assert.equal(settingsB.notifications.budgetAlerts, false);

  t.diagnostic("Account preference isolation checks passed");

  // Education

  const progress = {
    completedLessonIds: ["integration-lesson"],
    completedAt: {
      "integration-lesson": new Date().toISOString()
    },
    readingProgress: {
      "integration-lesson": 100
    },
    bookmarkedLessonIds: ["integration-lesson"],
    quizScores: {
      "integration-lesson": {
        score: 2,
        total: 3,
        completedAt: new Date().toISOString()
      }
    }
  };

  await api("/education/progress", {
    method: "PUT",
    token: a.token,
    body: { progress },
    status: 204
  });

  const educationA = await api("/education/progress", {
    token: a.token
  });

  const educationB = await api("/education/progress", {
    token: b.token
  });

  assert.deepEqual(educationA.progress, progress);
  assert.deepEqual(educationB.progress.completedLessonIds, []);

  t.diagnostic("Education progress isolation checks passed");

  // Money Mentor

  const mentor = await api("/mentor/chat", {
    method: "POST",
    token: a.token,
    body: {
      messages: [
        {
          role: "user",
          content: "Explain budgeting"
        }
      ]
    }
  });

  assert.equal(mentor.purpose, "FINANCIAL_EDUCATION");

  assert.equal(mentor.message.role, "assistant");

  t.diagnostic("Money Mentor integration passed");

  // Account export

  const exported = await api("/auth/export", {
    method: "POST",
    token: a.token,
    body: {
      currentPassword: a.password
    }
  });

  assert.equal(exported.account.id, a.id);
  assert.equal(exported.account.financeTransactions.length, 1);

  assert.equal(
    exported.account.financeTransactions[0].amountPaise,
    "500000"
  );

  assert.equal("passwordHash" in exported.account, false);
  assert.equal("authVersion" in exported.account, false);

  t.diagnostic("Account export checks passed");

  // Account deletion

  await deleteTestAccount(a);

  await api("/auth/me", {
    token: a.token,
    status: 401
  });

  const remaining = await api("/auth/me", {
    token: b.token
  });

  assert.equal(remaining.user.id, b.id);

  t.diagnostic("Account deletion and remaining account checks passed");
});