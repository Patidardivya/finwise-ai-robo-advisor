import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { randomUUID, randomBytes } from "node:crypto";

const BASE = "http://127.0.0.1:3101";

test("transactions, pagination, reports and Money Mentor workflows", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);

  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomBytes(6).toString("hex");

  const registration = await request.post(
    `${BASE}/api/auth/register`,
    {
      data: {
        name: "Transaction Test User",
        email,
        password,
      },
      maxRedirects: 0,
    },
  );

  expect(registration.status()).toBe(201);

  const registered = await registration.json();

  expect(registered.user.email).toBe(email);

  const login = await request.post(
    `${BASE}/api/auth/login`,
    {
      data: { email, password },
      maxRedirects: 0,
    },
  );

  expect(login.status()).toBe(200);

  const session = await login.json();

  expect(session.user.id).toBe(registered.user.id);

  const headers = {
    Authorization: `Bearer ${session.token}`,
  };

  try {
    await page.goto("/login");

    await page.getByLabel("Email address").fill(email);

    await page.getByLabel("Password", {
      exact: true,
    }).fill(password);

    await page.locator("form").getByRole("button", {
      name: "Sign In",
      exact: true,
    }).click();

    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("link", {
      name: "Transactions",
      exact: true,
    }).click();

    await expect(page).toHaveURL(/\/transactions$/);

    await expect(
      page.getByText("No transactions yet", {
        exact: true,
      }),
    ).toBeVisible();

    await page.getByRole("button", {
      name: "Add transaction",
      exact: true,
    }).first().click();

    const dialog = page.getByRole("dialog");

    await dialog.getByLabel("Description").fill(
      "Browser test groceries",
    );

    await dialog.getByLabel("Amount (INR)").fill("1250.50");

    await dialog.getByLabel("Category").selectOption(
      "groceries",
    );

    await dialog.getByRole("button", {
      name: "Add transaction",
      exact: true,
    }).click();

    await expect(dialog).not.toBeVisible();

    const table = page.getByRole("table", {
      name: "Transactions",
    });

    await expect(
      table.getByText("Browser test groceries", {
        exact: true,
      }),
    ).toBeVisible();

    await page.getByRole("button", {
      name: "Edit Browser test groceries",
      exact: true,
    }).click();

    await dialog.getByLabel("Description").fill(
      "Updated groceries",
    );

    await dialog.getByLabel("Amount (INR)").fill("1500.75");

    await dialog.getByRole("button", {
      name: "Save changes",
      exact: true,
    }).click();

    await expect(dialog).not.toBeVisible();

    await expect(
      table.getByText("Updated groceries", {
        exact: true,
      }),
    ).toBeVisible();

    const snapshot = await request.get(
      `${BASE}/api/finance/snapshot`,
      { headers, maxRedirects: 0 },
    );

    expect(snapshot.status()).toBe(200);

    const financialData = await snapshot.json();

    expect(financialData.transactions).toHaveLength(1);

    expect(
      financialData.transactions[0].amountPaise,
    ).toBe(150075);

    const search = page.getByPlaceholder(
      "Search description or note",
    );

    await search.fill("nonexistent transaction");

    await expect(
      page.getByText("No matching transactions", {
        exact: true,
      }),
    ).toBeVisible();

    await search.fill("Updated groceries");

    await expect(
      table.getByText("Updated groceries", {
        exact: true,
      }),
    ).toBeVisible();

    await page.getByRole("button", {
      name: "Delete Updated groceries",
      exact: true,
    }).click();

    await dialog.getByRole("button", {
      name: "Delete",
      exact: true,
    }).click();

    await expect(dialog).not.toBeVisible();

    await expect(
      page.getByText("No transactions yet", {
        exact: true,
      }),
    ).toBeVisible();

    const finalSnapshot = await request.get(
      `${BASE}/api/finance/snapshot`,
      { headers, maxRedirects: 0 },
    );

    expect(finalSnapshot.status()).toBe(200);

    const finalData = await finalSnapshot.json();

    expect(finalData.transactions).toHaveLength(0);

    await test.step("Verify transaction pagination", async () => {
      for (let i = 1; i <= 11; i++) {
        const day = String(i).padStart(2, "0");

        const created = await request.post(
          `${BASE}/api/finance/transactions`,
          {
            headers,
            maxRedirects: 0,
            data: {
              description: `Pagination record ${day}`,
              amountPaise: 10000,
              currency: "INR",
              type: "expense",
              category: "groceries",
              date: `2025-01-${day}`,
            },
          },
        );

        expect(created.status()).toBe(201);
      }

      // Remount the Transactions page to fetch fresh records.
      await page.getByRole("link", {
        name: "Overview",
        exact: true,
      }).click();

      await page.getByRole("link", {
        name: "Transactions",
        exact: true,
      }).click();

      const rows = table.locator("tbody tr");

      await expect(rows).toHaveCount(11);

      await page.getByLabel("Rows per page").selectOption("10");

      await expect(rows).toHaveCount(10);

      await expect(
        page.getByText("Page 1", { exact: false }),
      ).toBeVisible();

      await expect(
        rows.first().getByText("Pagination record 11", {
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        rows.last().getByText("Pagination record 02", {
          exact: true,
        }),
      ).toBeVisible();

      const next = page.getByRole("button", {
        name: "Next",
        exact: true,
      });

      const previous = page.getByRole("button", {
        name: "Previous",
        exact: true,
      });

      await expect(previous).toBeDisabled();
      await expect(next).toBeEnabled();

      await next.click();

      await expect(rows).toHaveCount(1);

      await expect(
        table.getByText("Pagination record 01", {
          exact: true,
        }),
      ).toBeVisible();

      await expect(next).toBeDisabled();
      await expect(previous).toBeEnabled();

      await previous.click();

      await expect(rows).toHaveCount(10);

      await next.click();

      await expect(rows).toHaveCount(1);

      // Changing search must reset pagination to page one.
      await search.fill("Pagination record 05");

      await expect(
        table.getByText("Pagination record 05", {
          exact: true,
        }),
      ).toBeVisible();

      await expect(rows).toHaveCount(1);

      await expect(previous).toBeDisabled();
      await expect(next).toBeDisabled();

      await search.fill("");

      await expect(rows).toHaveCount(10);

      await page.getByLabel("Rows per page").selectOption("50");

      await expect(rows).toHaveCount(11);

      await expect(next).toBeDisabled();
      await expect(previous).toBeDisabled();

      const snapshot = await request.get(
        `${BASE}/api/finance/snapshot`,
        { headers, maxRedirects: 0 },
      );

      expect(snapshot.status()).toBe(200);

      const data = await snapshot.json();

      expect(data.transactions).toHaveLength(11);

      const totalPaise = data.transactions.reduce(
        (sum: number, transaction: { amountPaise: number }) =>
          sum + transaction.amountPaise,
        0,
      );

      expect(totalPaise).toBe(110000);
    });

    await test.step("Verify financial reports and CSV export", async () => {
      const income = await request.post(
        `${BASE}/api/finance/transactions`,
        {
          headers,
          maxRedirects: 0,
          data: {
            description: "Report test salary",
            amountPaise: 100050,
            currency: "INR",
            type: "income",
            category: "salary",
            date: "2025-01-05",
          },
        },
      );

      expect(income.status()).toBe(201);

      await page.getByRole("link", {
        name: "Financial Reports",
        exact: true,
      }).click();

      await expect(page).toHaveURL(/\/reports$/);

      await page.getByLabel("Period").selectOption("custom");

      await page.getByLabel("Start date").fill("2025-01-01");
      await page.getByLabel("End date").fill("2025-01-05");

      const main = page.getByRole("main");

      await expect(
        main.getByText("6 recorded transactions", {
          exact: false,
        }),
      ).toBeVisible();

      const report = page.locator("#financial-report");

      await expect(
        report.getByText("Total income", {
          exact: true,
        }).locator(".."),
      ).toContainText("1,000.50");

      await expect(
        report.getByText("Total expenses", {
          exact: true,
        }).locator(".."),
      ).toContainText("500");

      await expect(
        report.locator("p").filter({
          hasText: /^Net savings$/,
        }).locator(".."),
      ).toContainText("500.50");

      const exportButton = page.getByRole("button", {
        name: "Export CSV",
        exact: true,
      });

      await expect(exportButton).toBeEnabled();

      await expect(
        page.getByRole("button", {
          name: "Print / Save as PDF",
          exact: true,
        }),
      ).toBeEnabled();

      const downloadPromise = page.waitForEvent("download");

      await exportButton.click();

      const download = await downloadPromise;

      expect(download.suggestedFilename()).toBe(
        "finwise-transactions-2025-01-01-to-2025-01-05-INR.csv",
      );

      expect(await download.failure()).toBeNull();

      const csv = await readFile(await download.path(), "utf8");

      expect(csv.startsWith("\uFEFF")).toBe(true);

      const lines = csv.replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);

      expect(lines[0]).toBe(
        "date,description,amount,type,category,note",
      );

      expect(lines).toHaveLength(7);

      expect(lines).toContain(
        '"2025-01-05","Report test salary",1000.50,"income","salary",""',
      );

      for (let i = 1; i <= 5; i++) {
        const day = String(i).padStart(2, "0");

        expect(lines).toContain(
          `"2025-01-${day}","Pagination record ${day}",100.00,"expense","groceries",""`,
        );
      }

      expect(csv).not.toContain("Pagination record 06");

      // Invalid report period.
      await page.getByLabel("Start date").fill("2025-02-01");

      await expect(
        main.getByText("Start date must not be after the end date."),
      ).toBeVisible();

      await expect(exportButton).toBeDisabled();

      // Valid period without records.
      await page.getByLabel("End date").fill("2025-02-28");

      await expect(
        main.getByRole("heading", {
          name: "No transactions recorded",
          exact: true,
        }),
      ).toBeVisible();

      await expect(exportButton).toBeDisabled();
    });

    await test.step("Verify Money Mentor consent and privacy", async () => {
      await page.getByRole("link", {
        name: /^AI Money Mentor/,
      }).click();

      await expect(page).toHaveURL(/\/mentor$/);

      const consent = page.getByRole("checkbox", {
        name: "Enable optional AI responses",
      });

      const input = page.getByLabel("Ask the mentor a question");

      const send = page.getByRole("button", {
        name: "Send question",
        exact: true,
      });

      const newChat = page.getByRole("button", {
        name: "New chat",
        exact: true,
      });

      const conversation = page.getByRole("list", {
        name: "Conversation",
      });

      await expect(consent).not.toBeChecked();
      await expect(consent).toBeEnabled();
      await expect(send).toBeDisabled();

      async function ask(
        question: string,
        allowExternalAi: boolean,
        expectedMessageCount: number,
      ) {
        await input.fill(question);

        const responsePromise = page.waitForResponse(
          (response) =>
            response.url() === `${BASE}/api/mentor/chat` &&
            response.request().method() === "POST",
        );

        await send.click();

        const response = await responsePromise;

        expect(response.status()).toBe(200);

        const body = response.request().postDataJSON();

        expect(body.allowExternalAi).toBe(allowExternalAi);

        expect(body.messages).toHaveLength(expectedMessageCount);

        expect(body.messages.at(-1)).toEqual({
          role: "user",
          content: question,
        });

        // Only conversation data and consent may be submitted.
        expect(Object.keys(body).sort()).toEqual([
          "allowExternalAi",
          "messages",
        ]);

        expect(JSON.stringify(body)).not.toContain(
          "Report test salary",
        );

        const reply = await response.json();

        expect(reply.engineVersion).toBe("mentor-rules-v1");
        expect(reply.purpose).toBe("FINANCIAL_EDUCATION");

        await expect(
          conversation.getByText("Rule-based response", {
            exact: true,
          }),
        ).toHaveCount((expectedMessageCount + 1) / 2);

        await expect(newChat).toBeEnabled();

        return reply;
      }

      // Default private conversation.
      const localReply = await ask(
        "Explain compound interest",
        false,
        1,
      );

      expect(localReply.message.content).toContain("1,210");

      await expect(consent).toBeDisabled();

      await expect(
        page.getByText(
          "Start a new chat to enable external AI responses.",
        ),
      ).toBeVisible();

      // Reset clears history and permits a new consent decision.
      await newChat.click();

      await expect(conversation).toHaveCount(0);
      await expect(consent).not.toBeChecked();
      await expect(consent).toBeEnabled();

      await consent.check();

      await expect(
        page.getByText("AI requested", { exact: true }),
      ).toBeVisible();

      // Provider is disabled during testing; verify local fallback.
      await ask("Explain budgeting", true, 1);

      // Revoking consent must apply to the next message.
      await consent.uncheck();

      await ask("Explain emergency funds", false, 3);

      await expect(consent).toBeDisabled();

      // Verify privacy protection using fictional account details.
      await newChat.click();
      await consent.check();

      const privateReply = await ask(
        "My bank account number is 1234567890.",
        true,
        1,
      );

      expect(privateReply.message.content).toMatch(/privacy/i);

      await newChat.click();

      await expect(consent).not.toBeChecked();
      await expect(conversation).toHaveCount(0);

      await expect(
        page.getByRole("heading", {
          name: "What would you like to understand?",
        }),
      ).toBeVisible();

      await expect(input).toHaveValue("");
    });

  } finally {
    expect(email).toMatch(
      /^e2e-[a-f0-9-]+@example\.com$/,
    );

    const me = await request.get(
      `${BASE}/api/auth/me`,
      { headers, maxRedirects: 0 },
    );

    expect(me.status()).toBe(200);

    const profile = await me.json();

    expect(profile.user.email).toBe(email);
    expect(profile.user.id).toBe(registered.user.id);

    const deleted = await request.post(
      `${BASE}/api/auth/delete-account`,
      {
        headers,
        data: {
          currentPassword: password,
          confirmation: "DELETE",
        },
        maxRedirects: 0,
      },
    );

    expect(deleted.status()).toBe(204);
  }
});
