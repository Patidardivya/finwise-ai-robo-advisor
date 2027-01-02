import { test, expect } from "@playwright/test";

test("password recovery browser workflow", async ({ page }) => {
  test.setTimeout(60000);

  const email = "recovery-browser@example.com";
  const code = "01234567";
  const password = "TestPassword42-extra";

  let requests = 0;
  let confirmations = 0;

  await page.route(
    "**/api/auth/password-reset/request",
    async (route) => {
      expect(route.request().method()).toBe("POST");

      expect(route.request().postDataJSON()).toEqual({
        email,
      });

      expect(
        route.request().headers()["authorization"],
      ).toBeUndefined();

      requests++;

      await route.fulfill({
        status: 202,
        json: {
          message: "If an eligible account exists, recovery instructions will be sent.",
        },
      });
    },
  );

  await page.route(
    "**/api/auth/password-reset/confirm",
    async (route) => {
      const body = route.request().postDataJSON();

      expect(route.request().method()).toBe("POST");
      expect(body.email).toBe(email);

      expect(
        route.request().headers()["authorization"],
      ).toBeUndefined();

      confirmations++;

      if (body.token !== code) {
        await route.fulfill({
          status: 400,
          json: {
            error: "Invalid recovery code",
          },
        });

        return;
      }

      expect(body.newPassword).toBe(password);
      expect(body.confirmPassword).toBe(password);

      await route.fulfill({
        status: 200,
        json: {
          message: "Password reset successful. Please sign in again.",
        },
      });
    },
  );

  await page.goto("/login");

  await page.getByRole("link", {
    name: "Forgot password?",
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/forgot-password$/);

  await expect(
    page.getByRole("heading", {
      name: "Forgot your password?",
      exact: true,
    }),
  ).toBeVisible();

  const send = page.getByRole("button", {
    name: "Send recovery code",
    exact: true,
  });

  // Invalid email must not trigger an API request.
  await send.click();

  await expect(
    page.getByText("Enter a valid email address.", {
      exact: true,
    }),
  ).toBeVisible();

  expect(requests).toBe(0);

  await page.getByLabel("Email address").fill(email);

  await send.click();

  await expect(
    page.getByRole("heading", {
      name: "Reset your password",
      exact: true,
    }),
  ).toBeVisible();

  expect(requests).toBe(1);

  await expect(
    page.getByLabel("Registered email address"),
  ).toHaveValue(email);

  const input = page.getByLabel("Recovery code");

  await expect(input).toHaveAttribute("maxlength", "8");
  await expect(input).toHaveAttribute("inputmode", "numeric");
  await expect(input).toHaveAttribute(
    "autocomplete",
    "one-time-code",
  );

  const reset = page.getByRole("button", {
    name: "Reset password",
    exact: true,
  });

  await input.fill("1234567");

  await reset.click();

  await expect(
    page.getByText(
      "Enter the 8-digit recovery code from your email.",
      { exact: true },
    ),
  ).toBeVisible();

  expect(confirmations).toBe(0);

  // Reject mismatched passwords before contacting the API.
  await input.fill(code);

  await page.getByLabel("New password", {
    exact: true,
  }).fill(password);

  await page.getByLabel("Confirm new password", {
    exact: true,
  }).fill("DifferentPassword123");

  await reset.click();

  await expect(
    page.getByText("Passwords do not match.", {
      exact: true,
    }),
  ).toBeVisible();

  expect(confirmations).toBe(0);

  // Reject a well-formed but incorrect recovery code.
  await input.fill("87654321");

  await page.getByLabel("Confirm new password", {
    exact: true,
  }).fill(password);

  await reset.click();

  await expect(
    page.getByText(
      "The recovery code or submitted details are invalid.",
      { exact: true },
    ),
  ).toBeVisible();

  expect(confirmations).toBe(1);

  // Complete recovery with the correct eight-digit code.
  await input.fill(code);

  await reset.click();

  await expect(
    page.getByRole("heading", {
      name: "Password reset successful",
      exact: true,
    }),
  ).toBeVisible();

  expect(confirmations).toBe(2);

  await page.getByRole("link", {
    name: "Sign in with new password",
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/login$/);

  // Verify the alternative path for an existing recovery code.
  await page.getByRole("link", {
    name: "Forgot password?",
    exact: true,
  }).click();

  await page.getByRole("button", {
    name: "Already have a recovery code?",
    exact: true,
  }).click();

  await expect(
    page.getByLabel("Registered email address"),
  ).toBeVisible();

  await expect(
    page.getByLabel("Recovery code"),
  ).toBeVisible();
});
