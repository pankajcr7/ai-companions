import { expect, test } from "@playwright/test";

test("sign-in keeps its password controls, failure feedback, and workspace redirect", async ({ page }) => {
  let signedIn = false;
  let attempts = 0;
  await page.route("**/api/auth-config", (route) => route.fulfill({ json: { google: true } }));
  await page.route("**/api/me", (route) => route.fulfill(signedIn
    ? { json: { workspaces: [{ slug: "demo-company" }] } }
    : { status: 401, json: {} }));
  await page.route("**/api/auth/sign-in/email", async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ email: "owner@example.com", password: "test-password" });
    attempts++;
    if (attempts === 1) {
      await route.fulfill({ status: 401, json: { message: "Email or password is incorrect." } });
      return;
    }
    signedIn = true;
    await route.fulfill({ json: { user: { id: "test-owner" }, redirect: false } });
  });
  await page.route("**/w/demo-company", (route) => route.fulfill({ contentType: "text/html", body: "<title>Test workspace</title>" }));
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
  await expect(page.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/sign-up");
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toHaveAttribute("autocomplete", "current-password");
  await page.getByLabel("Email", { exact: true }).fill("owner@example.com");
  await password.fill("test-password");
  await page.getByRole("button", { name: "Show password" }).press("Enter");
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).press("Enter");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Email or password is incorrect.");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/w\/demo-company$/);
});

test("sign-up works at phone width and preserves the onboarding route", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let signedUp = false;
  await page.route("**/api/auth-config", (route) => route.fulfill({ json: { google: false } }));
  await page.route("**/api/me", (route) => route.fulfill(signedUp
    ? { json: { workspaces: [] } }
    : { status: 401, json: {} }));
  await page.route("**/api/auth/sign-up/email", async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ name: "Test Owner", email: "new@example.com", password: "test-password" });
    signedUp = true;
    await route.fulfill({ json: { user: { id: "test-owner" } } });
  });
  await page.route("**/onboarding", (route) => route.fulfill({ contentType: "text/html", body: "<title>Test onboarding</title>" }));
  await page.goto("/sign-up");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
  await expect(page.getByText(/Google sign-in isn't set up/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByLabel("Name", { exact: true }).fill("Test Owner");
  await page.getByLabel("Email", { exact: true }).fill("new@example.com");
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toHaveAttribute("autocomplete", "new-password");
  await password.fill("test-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
});
