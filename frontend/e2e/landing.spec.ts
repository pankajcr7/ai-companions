import { expect, test } from "@playwright/test";

test("the landing page presents the five core capabilities without a film or Mission Room", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("heading", {level: 1})).toHaveText(/Make anything\s+with\s+Agent Company/);
  await expect(page.getByRole("link", {name: "Create your team"}).first()).toHaveAttribute("href", "/sign-up");
  await page.getByRole("link", {name: "Explore capabilities"}).click();
  const capabilities = page.getByRole("region", {name: "Make it. Edit it. Build it."});
  await expect(capabilities.locator("article")).toHaveCount(5);
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.getByRole("region", {name: "Mission Room"})).toHaveCount(0);
  await expect(page.locator("#team .ac-still")).toBeAttached();
  expect(errors).toEqual([]);
});

test("the footer links to Privacy and Terms, and both pages open", async ({ page }) => {
  await page.goto("/");
  const legal = page.getByRole("navigation", { name: "Legal" });
  await legal.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1, name: "Terms" })).toBeVisible();
});
