import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Public UI smoke tests must not access the backend.
  await page.route("**/api/**", (route) => route.abort());
});

test("landing page opens registration", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "Take Control of Your Financial Future.",
    }),
  ).toBeVisible();

  await page.locator('section[aria-labelledby="landing-heading"]').getByRole("link", {
    name: "Get Started",
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/login\?mode=register$/);

  await expect(
    page.getByRole("heading", {
      name: "Create your account",
    }),
  ).toBeVisible();
});

test("protected routes redirect anonymous visitors", async ({ page }) => {
  for (const path of [
    "/dashboard",
    "/transactions",
    "/reports",
    "/mentor",
    "/settings",
  ]) {
    await page.goto(path);

    await expect(page).toHaveURL(/\/login$/);

    await expect(
      page.getByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeVisible();
  }
});

test("login form validates missing credentials", async ({ page }) => {
  await page.goto("/login");

  await page.locator("form").getByRole("button", {
    name: "Sign In",
    exact: true,
  }).click();

  await expect(
    page.getByText("Enter a valid email address."),
  ).toBeVisible();

  await expect(
    page.getByText("Enter your password."),
  ).toBeVisible();
});

test("mobile login has accessible inputs and no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({
    width: 390,
    height: 844,
  });

  await page.goto("/login");

  await expect(
    page.getByLabel("Email address"),
  ).toBeVisible();

  await expect(
    page.getByLabel("Password", { exact: true }),
  ).toBeVisible();

  await expect.poll(async () =>
    page.evaluate(() => (
      document.documentElement.scrollWidth
      <= window.innerWidth
    ))
  ).toBe(true);
});
