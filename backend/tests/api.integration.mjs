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
  return randomBytes(4).toString("hex");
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

async function createTestAccount(t, password = randomPassword(), concurrent = false) {
  const email = `integration-${randomUUID()}@example.com`;

  let registered;

  if (concurrent) {
    const register = (address) => fetch(`${BASE}/auth/register`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: "FinWise Integration Test",
        email: address,
        password
      }),
      redirect: "error",
      signal: AbortSignal.timeout(15000)
    });

    const results = await Promise.all([
      register(email),
      register(` ${email.toUpperCase()} `)
    ]);

    assert.deepEqual(
      results.map((response) => response.status)
        .sort((a, b) => a - b),
      [201, 409]
    );

    const success = results.find(
      (response) => response.status === 201
    );

    const duplicate = results.find(
      (response) => response.status === 409
    );

    registered = await success.json();

    assert.equal(
      (await duplicate.json()).error,
      "Email already registered"
    );

    assert.equal(registered.user.email, email);

    t.diagnostic("Concurrent duplicate registration checks passed");

  } else {
    registered = await api("/auth/register", {
      method: "POST",
      body: {
        name: "FinWise Integration Test",
        email,
        password
      },
      status: 201
    });
  }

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
  const b = await createTestAccount(t, randomBytes(7).toString("hex") + "x", true);

  assert.notEqual(a.id, b.id);

  await api("/auth/me", { status: 401 });

  await api("/finance/snapshot", { status: 401 });

  // Password policy regression tests

  for (const length of [7, 16]) {
    await api("/auth/register", {
      method: "POST",
      body: {
        name: "Password Policy Test",
        email: `integration-${randomUUID()}@example.com`,
        password: "Abcdef123456789!".slice(0, length)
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
      newPassword: "Abc1234"
    },
    status: 400
  });

  const newPassword = randomBytes(7).toString("hex") + "x";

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


  // Duplicate email registration protection

  const duplicatePassword = `Dup-${randomBytes(5).toString("hex")}`;

  assert.notEqual(duplicatePassword, a.password);

  for (const email of [
    a.email,
    a.email.toUpperCase(),
    `   ${a.email}   `
  ]) {
    const rejected = await api("/auth/register", {
      method: "POST",
      body: {
        name: "Duplicate Account Attempt",
        email,
        password: duplicatePassword
      },
      status: 409
    });

    assert.equal(
      rejected.error,
      "Email already registered"
    );
  }

  // Duplicate registration cannot replace the existing password.

  await api("/auth/login", {
    method: "POST",
    body: {
      email: a.email,
      password: duplicatePassword
    },
    status: 401
  });

  // Original credentials still work with normalized email input.

  const originalLogin = await api("/auth/login", {
    method: "POST",
    body: {
      email: ` ${a.email.toUpperCase()} `,
      password: a.password
    }
  });

  assert.equal(originalLogin.user.id, a.id);
  assert.equal(originalLogin.user.email, a.email);
  assert.equal(originalLogin.user.name, "FinWise Integration Test");

  const preservedFinance = await api("/finance/snapshot", {
    token: originalLogin.token
  });

  assert.deepEqual(
    preservedFinance.transactions,
    snapshotA.transactions
  );

  assert.deepEqual(
    preservedFinance.budgets,
    snapshotA.budgets
  );

  assert.deepEqual(
    preservedFinance.goals,
    snapshotA.goals
  );

  t.diagnostic("Duplicate email protection checks passed");
  t.diagnostic("Existing credentials and financial records preserved");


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


// Display currency authentication and account isolation

  await api("/exchange-rates", {
    status: 401
  });

  await api("/settings", {
    method: "PATCH",
    body: { currency: "USD" },
    status: 401
  });

  assert.equal(settingsA.currency, "INR");
  assert.equal(settingsB.currency, "INR");

  for (const currency of [
    "USD", "GBP", "EUR", "CAD", "AUD",
    "JPY", "AED", "CHF", "SGD", "INR"
  ]) {
    const saved = await api("/settings", {
      method: "PATCH",
      token: a.token,
      body: { currency }
    });

    assert.equal(saved.currency, currency);
    assert.equal(saved.theme, "dark");
    assert.equal(saved.notifications.budgetAlerts, true);

    const restored = await api("/settings", {
      token: a.token
    });

    assert.equal(restored.currency, currency);
  }

  await api("/settings", {
    method: "PATCH",
    token: a.token,
    body: { currency: "USD" }
  });

  await api("/settings", {
    method: "PATCH",
    token: b.token,
    body: { currency: "EUR" }
  });

  for (const currency of [
    "INVALID", "usd", "", null, 123
  ]) {
    await api("/settings", {
      method: "PATCH",
      token: a.token,
      body: { currency },
      status: 400
    });
  }

  await api("/settings", {
    method: "PATCH",
    token: a.token,
    body: { theme: "dark" }
  });

  const currencyA = await api("/settings", {
    token: a.token
  });

  const currencyB = await api("/settings", {
    token: b.token
  });

  assert.equal(currencyA.currency, "USD");
  assert.equal(currencyB.currency, "EUR");

  t.diagnostic("Currency preference persistence checks passed");

  const unchangedFinance = await api("/finance/snapshot", {
    token: a.token
  });

  assert.deepEqual(
    unchangedFinance.transactions,
    snapshotA.transactions
  );

  assert.deepEqual(
    unchangedFinance.budgets,
    snapshotA.budgets
  );

  assert.deepEqual(
    unchangedFinance.goals,
    snapshotA.goals
  );

  t.diagnostic("Original INR financial records preserved");

  t.diagnostic("Currency preference account isolation passed");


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

  assert.equal(mentor.engineVersion, "mentor-rules-v1");

  const mentorLocal = await api("/mentor/chat", {
    method: "POST",
    token: a.token,
    body: {
      allowExternalAi: false,
      messages: [{
        role: "user",
        content: "Explain compound interest"
      }]
    }
  });

  assert.equal(mentorLocal.engineVersion, "mentor-rules-v1");
  assert.match(mentorLocal.message.content, /1,210/);

  await api("/mentor/chat", {
    method: "POST",
    token: a.token,
    status: 400,
    body: {
      allowExternalAi: "true",
      messages: [{
        role: "user",
        content: "Explain budgeting"
      }]
    }
  });

  const mentorPrivate = await api("/mentor/chat", {
    method: "POST",
    token: a.token,
    body: {
      allowExternalAi: true,
      messages: [{
        role: "user",
        content: "My bank account number is 1234567890."
      }]
    }
  });

  assert.equal(mentorPrivate.engineVersion, "mentor-rules-v1");
  assert.match(mentorPrivate.message.content, /privacy/i);

  const mentorPersonal = await api("/mentor/chat", {
    method: "POST",
    token: a.token,
    body: {
      allowExternalAi: true,
      messages: [{
        role: "user",
        content: "Should I buy stocks?"
      }]
    }
  });

  assert.equal(mentorPersonal.engineVersion, "mentor-rules-v1");
  assert.match(mentorPersonal.message.content, /not a financial advisor/i);

  t.diagnostic("Hybrid Money Mentor consent checks passed");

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

  // CSV transaction import integration tests

  const importPath = "/finance/transactions/import";

  const csvRows = [
    {
      description: "CSV test salary",
      amountPaise: 2500000,
      currency: "INR",
      type: "income",
      category: "salary",
      date: "2026-01-01"
    },
    {
      description: "CSV test groceries",
      amountPaise: 125050,
      currency: "INR",
      type: "expense",
      category: "groceries",
      date: "2026-01-02",
      note: "Test purchase"
    }
  ];

  const importBody = {
    requestId: randomUUID(),
    transactions: csvRows
  };

  async function importSnapshot(account) {
    return api("/finance/snapshot", {
      token: account.token
    });
  }

  async function submitImport(account, body, status) {
    return api(importPath, {
      method: "POST",
      token: account.token,
      body,
      status
    });
  }

  const initialA = await importSnapshot(a);
  const initialB = await importSnapshot(b);

  // Authentication required

  await api(importPath, {
    method: "POST",
    body: importBody,
    status: 401
  });

  // Every row must be valid before anything is saved.

  await submitImport(a, {
    requestId: importBody.requestId,
    transactions: [
      csvRows[0],
      { ...csvRows[1], amountPaise: -100 }
    ]
  }, 400);

  await submitImport(a, {
    requestId: randomUUID(),
    transactions: []
  }, 400);

  await submitImport(a, {
    requestId: randomUUID(),
    transactions: [
      { ...csvRows[0], date: "2026-02-30" }
    ]
  }, 400);

  await submitImport(a, {
    requestId: randomUUID(),
    transactions: [
      { ...csvRows[0], userId: b.id }
    ]
  }, 400);

  assert.deepEqual(
    (await importSnapshot(a)).transactions,
    initialA.transactions
  );

  t.diagnostic("CSV authentication and validation checks passed");

  // Successful import

  const imported = await submitImport(a, importBody, 201);

  assert.equal(imported.requestId, importBody.requestId);
  assert.equal(imported.importedCount, 2);
  assert.equal(imported.replayed, false);

  const afterImport = await importSnapshot(a);

  assert.equal(
    afterImport.transactions.length,
    initialA.transactions.length + 2
  );

  const importedExpense = afterImport.transactions.find(
    (row) => row.description === "CSV test groceries"
  );

  assert.equal(importedExpense?.amountPaise, 125050);
  assert.equal(importedExpense?.note, "Test purchase");

  t.diagnostic("CSV import and monetary accuracy checks passed");

  // Safe retries

  const repeated = await submitImport(a, importBody, 200);

  assert.equal(repeated.importedCount, 2);
  assert.equal(repeated.replayed, true);

  await submitImport(a, {
    ...importBody,
    transactions: [
      { ...csvRows[0], amountPaise: 999900 },
      csvRows[1]
    ]
  }, 409);

  assert.deepEqual(
    (await importSnapshot(a)).transactions,
    afterImport.transactions
  );

  t.diagnostic("CSV retry and request conflict checks passed");

  // Account isolation

  assert.deepEqual(
    (await importSnapshot(b)).transactions,
    initialB.transactions
  );

  const independent = await submitImport(b, importBody, 201);

  assert.equal(independent.replayed, false);
  assert.equal(independent.importedCount, 2);

  assert.deepEqual(
    (await importSnapshot(a)).transactions,
    afterImport.transactions
  );

  t.diagnostic("CSV account isolation checks passed");

  // Concurrent requests with the same request ID

  const concurrentBody = {
    requestId: randomUUID(),
    transactions: [{
      ...csvRows[1],
      description: "CSV concurrent request test"
    }]
  };

  const responses = await Promise.all(
    [1, 2].map(() => fetch(`${BASE}${importPath}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${a.token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(concurrentBody),
      signal: AbortSignal.timeout(15000)
    }))
  );

  assert.deepEqual(
    responses.map((response) => response.status)
      .sort((x, y) => x - y),
    [200, 201]
  );

  const receipts = await Promise.all(
    responses.map((response) => response.json())
  );

  assert.equal(
    receipts.filter((receipt) => receipt.replayed).length,
    1
  );

  assert.equal(
    (await importSnapshot(a)).transactions.filter(
      (row) => row.description === "CSV concurrent request test"
    ).length,
    1
  );

  t.diagnostic("CSV concurrent request checks passed");

  // Request size and transaction count limits

  const excessiveRows = {
    requestId: randomUUID(),
    transactions: Array.from({ length: 101 }, () => ({
      description: "x",
      amountPaise: 1,
      currency: "INR",
      type: "expense",
      category: "groceries",
      date: "2026-01-01"
    }))
  };

  assert.ok(
    Buffer.byteLength(JSON.stringify(excessiveRows)) <= 16384
  );

  const beforeLimits = await importSnapshot(a);

  await submitImport(a, excessiveRows, 400);

  await submitImport(a, {
    requestId: randomUUID(),
    transactions: [{
      ...csvRows[0],
      note: "x".repeat(17000)
    }]
  }, 413);

  assert.deepEqual(
    (await importSnapshot(a)).transactions,
    beforeLimits.transactions
  );

  t.diagnostic("CSV request limit checks passed");

  t.diagnostic("CSV import integration checks passed");

  // Paginated transaction history integration tests

  {
    const pagePath = "/finance/transactions";
    const marker = `pagination-${randomUUID()}`;

    function getPage(account, params = {}) {
      return api(
        `${pagePath}?${new URLSearchParams(params)}`,
        { token: account.token }
      );
    }

    await api(pagePath, { status: 401 });

    for (const query of [
      "limit=0",
      "limit=101",
      "limit=10&limit=20",
      "cursor=invalid",
      "type=invalid",
      "category=invalid",
      "from=2027-02-30",
      "from=2027-02-01&to=2027-01-01",
      `userId=${b.id}`
    ]) {
      await api(`${pagePath}?${query}`, {
        token: a.token,
        status: 400
      });
    }

    t.diagnostic("Pagination authentication and query validation passed");

    // Create multiple records sharing the same date and batch.
    const specialDescriptions = [
      "100%",
      "100X",
      "food_item",
      "foodXitem",
      "path\\name",
      "pathXname"
    ];

    const pageRows = Array.from(
      { length: 26 },
      (_, index) => ({
        description:
          `${marker} ${specialDescriptions[index] ?? `item ${index}`}`,
        amountPaise: 101 + index,
        currency: "INR",
        type: "expense",
        category: "groceries",
        date: "2027-01-01"
      })
    );

    pageRows.push({
      description: `${marker} salary`,
      amountPaise: 12345,
      currency: "INR",
      type: "income",
      category: "salary",
      date: "2027-01-02"
    });

    pageRows.push({
      description: "Pagination note-only record",
      amountPaise: 777,
      currency: "INR",
      type: "expense",
      category: "housing",
      date: "2026-12-31",
      note: `${marker} note-only`
    });

    await submitImport(a, {
      requestId: randomUUID(),
      transactions: pageRows
    }, 201);

    await submitImport(b, {
      requestId: randomUUID(),
      transactions: [{
        description: `${marker} other-account`,
        amountPaise: 9988,
        currency: "INR",
        type: "expense",
        category: "groceries",
        date: "2026-12-30"
      }]
    }, 201);

    const snapshotA = await importSnapshot(a);

    const expectedRows = snapshotA.transactions.filter(
      (row) =>
        row.description.includes(marker) ||
        (row.note ?? "").includes(marker)
    );

    assert.equal(expectedRows.length, 28);

    const expectedIncome = pageRows
      .filter((row) => row.type === "income")
      .reduce((sum, row) => sum + row.amountPaise, 0);

    const expectedExpenses = pageRows
      .filter((row) => row.type === "expense")
      .reduce((sum, row) => sum + row.amountPaise, 0);

    const defaultPage = await getPage(a, {
      q: marker
    });

    assert.equal(defaultPage.limit, 25);
    assert.equal(defaultPage.transactions.length, 25);
    assert.equal(defaultPage.matchingCount, 28);
    assert.equal(defaultPage.totalCount, snapshotA.transactions.length);
    assert.ok(defaultPage.nextCursor);

    assert.deepEqual(defaultPage.totals, {
      incomePaise: expectedIncome,
      expensePaise: expectedExpenses,
      currency: "INR"
    });

    const lastPage = await getPage(a, {
      q: marker,
      cursor: defaultPage.nextCursor
    });

    assert.equal(lastPage.transactions.length, 3);
    assert.equal(lastPage.nextCursor, null);
    assert.deepEqual(lastPage.totals, defaultPage.totals);

    t.diagnostic("Default page size and complete financial totals passed");

    // Traverse every page and ensure no record is skipped
    // or returned twice.

    const collected = [];
    let nextCursor = null;

    for (let attempt = 0; attempt < 10; attempt++) {
      const result = await getPage(a, {
        q: marker,
        limit: "5",
        ...(nextCursor ? { cursor: nextCursor } : {})
      });

      assert.ok(result.transactions.length <= 5);
      assert.equal(result.matchingCount, 28);
      assert.deepEqual(result.totals, defaultPage.totals);

      collected.push(...result.transactions);
      nextCursor = result.nextCursor;

      if (!nextCursor) break;
    }

    assert.equal(nextCursor, null);
    assert.equal(collected.length, 28);
    assert.equal(new Set(collected.map((row) => row.id)).size, 28);

    assert.deepEqual(
      collected.map((row) => row.id).sort(),
      expectedRows.map((row) => row.id).sort()
    );

    for (let index = 1; index < collected.length; index++) {
      assert.ok(
        collected[index - 1].date >= collected[index].date
      );
    }

    const repeatedPage = await getPage(a, {
      q: marker,
      limit: "5"
    });

    assert.deepEqual(
      repeatedPage.transactions,
      collected.slice(0, 5)
    );

    const sameDay = collected.filter(
      (row) => row.date === "2027-01-01"
    );

    assert.equal(sameDay.length, 26);

    assert.deepEqual(
      sameDay.map((row) => row.id),
      sameDay.map((row) => row.id).sort().reverse()
    );

    t.diagnostic("Stable pagination without missing or repeated records passed");

    // Type and category filters.

    const incomePage = await getPage(a, {
      q: marker,
      type: "income"
    });

    assert.equal(incomePage.matchingCount, 1);
    assert.equal(incomePage.totals.incomePaise, 12345);
    assert.equal(incomePage.totals.expensePaise, 0);

    const groceriesPage = await getPage(a, {
      q: marker,
      type: "expense",
      category: "groceries"
    });

    assert.equal(groceriesPage.matchingCount, 26);

    const datedPage = await getPage(a, {
      q: marker,
      from: "2027-01-01",
      to: "2027-01-01",
      limit: "100"
    });

    assert.equal(datedPage.transactions.length, 26);
    assert.equal(datedPage.nextCursor, null);

    t.diagnostic("Transaction category, type and date filters passed");

    // Search must support case-insensitive descriptions
    // and notes while treating wildcard characters literally.

    const upperCase = await getPage(a, {
      q: marker.toUpperCase()
    });

    assert.equal(upperCase.matchingCount, 28);

    const noteSearch = await getPage(a, {
      q: `${marker} note-only`
    });

    assert.equal(noteSearch.matchingCount, 1);
    assert.equal(noteSearch.transactions[0].amountPaise, 777);

    for (const text of ["100%", "food_item", "path\\name"]) {
      const literalSearch = await getPage(a, {
        q: `${marker} ${text}`
      });

      assert.equal(literalSearch.matchingCount, 1);

      assert.equal(
        literalSearch.transactions[0].description,
        `${marker} ${text}`
      );
    }

    const emptyPage = await getPage(a, {
      q: randomUUID()
    });

    assert.deepEqual(emptyPage.transactions, []);
    assert.equal(emptyPage.matchingCount, 0);
    assert.equal(emptyPage.nextCursor, null);

    assert.deepEqual(emptyPage.totals, {
      incomePaise: 0,
      expensePaise: 0,
      currency: "INR"
    });

    t.diagnostic("Literal search and empty result handling passed");

    // Reusing another account's cursor must never grant
    // access to that account's financial records.

    const otherPage = await getPage(b, {
      q: marker,
      cursor: defaultPage.nextCursor
    });

    assert.equal(otherPage.matchingCount, 1);
    assert.equal(otherPage.transactions.length, 1);

    assert.equal(
      otherPage.transactions[0].description,
      `${marker} other-account`
    );

    assert.deepEqual(otherPage.totals, {
      incomePaise: 0,
      expensePaise: 9988,
      currency: "INR"
    });

    const response = await fetch(
      `${BASE}${pagePath}?limit=1`,
      {
        headers: {
          Authorization: `Bearer ${a.token}`
        },
        redirect: "error",
        signal: AbortSignal.timeout(15000)
      }
    );

    assert.equal(response.status, 200);

    assert.equal(
      response.headers.get("cache-control"),
      "no-store"
    );

    await response.json();

    t.diagnostic("Paginated transaction account isolation passed");
    t.diagnostic("Transaction pagination integration checks passed");
  }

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