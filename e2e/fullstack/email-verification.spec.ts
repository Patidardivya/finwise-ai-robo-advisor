import { test, expect } from "@playwright/test";
import { randomUUID, randomBytes } from "node:crypto";

const BASE = "http://127.0.0.1:3101";

test("email verification onboarding and sign-in", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);

  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomBytes(8).toString("hex");
  const correctCode = "01234567";

  let verified = false;
  let sent = 0;
  let registrationAttempted = false;

  // Mock only email verification. Authentication and
  // account storage continue using the isolated database.

  await page.route(
    "**/api/auth/email-verification/status",
    async (route) => {
      await route.fulfill({
        status: 200,
        json: {
          verified,
          deliveryAvailable: true,
        },
      });
    },
  );

  await page.route(
    "**/api/auth/email-verification/request",
    async (route) => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toEqual({});

      sent++;

      await route.fulfill({
        status: 202,
        json: {
          message: "Verification email requested successfully",
        },
      });
    },
  );

  await page.route(
    "**/api/auth/email-verification/confirm",
    async (route) => {
      const body = route.request().postDataJSON();

      if (body.token !== correctCode || sent === 0 || verified) {
        await route.fulfill({
          status: 400,
          json: {
            error: "Invalid verification code",
          },
        });

        return;
      }

      verified = true;

      await route.fulfill({
        status: 200,
        json: { verified: true },
      });
    },
  );

  async function signOut() {
    await page.getByRole("button", {
      name: "Open profile menu",
    }).click();

    await page.getByRole("button", {
      name: "Sign out",
      exact: true,
    }).click();

    await expect(page).toHaveURL(/\/login$/);
  }

  async function signIn() {
    await page.getByLabel("Email address").fill(email);

    await page.getByLabel("Password", {
      exact: true,
    }).fill(password);

    await page.locator("form").getByRole("button", {
      name: "Sign In",
      exact: true,
    }).click();
  }

  try {
    await test.step("Registration opens verification", async () => {
      await page.goto("/login?mode=register");

      await page.getByLabel("Full name").fill(
        "Verification Browser Test",
      );

      await page.getByLabel("Email address").fill(email);

      await page.getByLabel("Password", {
        exact: true,
      }).fill(password);

      await page.getByLabel("Confirm password").fill(password);

      registrationAttempted = true;

      await page.locator("form").getByRole("button", {
        name: "Create Account",
        exact: true,
      }).click();

      await expect(page).toHaveURL(/\/verify-email$/);

      await expect(
        page.getByRole("heading", {
          name: "Verify your email",
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        page.getByText("Unverified", { exact: true }),
      ).toBeVisible();

      expect(sent).toBe(0);
    });

    await test.step("Verification can be skipped", async () => {
      await page.getByRole("button", {
        name: "Skip for now",
        exact: true,
      }).click();

      await expect(page).toHaveURL(/\/dashboard$/);

      await signOut();
      await signIn();

      await expect(page).toHaveURL(/\/verify-email$/);

      expect(sent).toBe(0);
    });

    await test.step("Send code and validate countdown", async () => {
      await page.getByRole("button", {
        name: "Send verification code",
        exact: true,
      }).click();

      await expect(
        page.getByRole("button", {
          name: /^Resend in \d+s$/,
        }),
      ).toBeDisabled();

      expect(sent).toBe(1);
    });

    await test.step("Reject incorrect verification code", async () => {
      const input = page.getByLabel("Verification code");

      await expect(input).toHaveAttribute("maxlength", "8");
      await expect(input).toHaveAttribute("inputmode", "numeric");
      await expect(input).toHaveAttribute(
        "autocomplete",
        "one-time-code",
      );

      await input.fill("87654321");

      await page.getByRole("button", {
        name: "Verify & continue",
        exact: true,
      }).click();

      await expect(
        page.getByText(
          "The verification code is invalid, expired or already used.",
          { exact: true },
        ),
      ).toBeVisible();

      await expect(input).toHaveValue("");
      await expect(page).toHaveURL(/\/verify-email$/);

      expect(verified).toBe(false);
    });

    await test.step("Successful verification", async () => {
      await page.getByLabel("Verification code").fill(
        correctCode,
      );

      await page.getByRole("button", {
        name: "Verify & continue",
        exact: true,
      }).click();

      await expect(page).toHaveURL(/\/dashboard$/);

      expect(verified).toBe(true);
    });

    await test.step("Verified users bypass onboarding", async () => {
      await signOut();
      await signIn();

      await expect(page).toHaveURL(/\/dashboard$/);

      await page.getByRole("link", {
        name: "Settings",
        exact: true,
      }).click();

      await expect(page).toHaveURL(/\/settings$/);

      await expect(
        page.getByText("Verified", { exact: true }),
      ).toBeVisible();

      expect(sent).toBe(1);
    });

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

      if (login.status() !== 401) {
        expect(login.status()).toBe(200);

        const session = await login.json();

        expect(session.user.email).toBe(email);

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
