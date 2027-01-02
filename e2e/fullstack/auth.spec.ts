import { test, expect } from "@playwright/test";
import { randomUUID, randomBytes } from "node:crypto";

const BASE = "http://127.0.0.1:3101";

test("registration, login, logout and account cleanup", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);

  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomBytes(8).toString("hex");

  let registrationAttempted = false;
  let accountId: string | undefined;

  try {
    await page.goto("/login?mode=register");

    await page.getByLabel("Full name").fill("Browser Test User");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);

    registrationAttempted = true;

    const registration = page.waitForResponse(
      (response) =>
        response.url() === `${BASE}/api/auth/register` &&
        response.request().method() === "POST",
    );

    await page.locator("form").getByRole("button", {
      name: "Create Account",
      exact: true,
    }).click();

    const registrationResponse = await registration;

    expect(registrationResponse.status()).toBe(201);

    const registered = await registrationResponse.json();

    expect(registered.user.email).toBe(email);

    accountId = registered.user.id;

    expect(typeof accountId).toBe("string");

    await expect(page).toHaveURL(/\/dashboard$/, {
      timeout: 15000,
    });

    const profileMenu = page.getByRole("button", {
      name: "Open profile menu",
    });

    await expect(profileMenu).toBeVisible();
    await profileMenu.click();

    await page.getByRole("button", {
      name: "Sign out",
      exact: true,
    }).click();

    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);

    await page.locator("form").getByRole("button", {
      name: "Sign In",
      exact: true,
    }).click();

    await expect(page).toHaveURL(/\/dashboard$/, {
      timeout: 15000,
    });

    // Current sessions exist only in browser memory.
    await page.reload();

    await expect(page).toHaveURL(/\/login$/);

  } finally {
    if (registrationAttempted) {
      expect(email).toMatch(
        /^e2e-[a-f0-9-]+@example\.com$/,
      );

      const login = await request.post(
        `${BASE}/api/auth/login`,
        {
          data: { email, password },
          maxRedirects: 0,
        },
      );

      if (login.status() === 401 && !accountId) {
        // Registration did not create a usable account.
      } else {
        expect(login.status()).toBe(200);

        const session = await login.json();

        expect(session.user.email).toBe(email);

        if (accountId) {
          expect(session.user.id).toBe(accountId);
        }

        const headers = {
          Authorization: `Bearer ${session.token}`,
        };

        const me = await request.get(
          `${BASE}/api/auth/me`,
          { headers, maxRedirects: 0 },
        );

        expect(me.status()).toBe(200);

        const profile = await me.json();

        expect(profile.user.email).toBe(email);
        expect(profile.user.id).toBe(session.user.id);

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
    }
  }
});
