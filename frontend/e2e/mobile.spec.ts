import { expect, type Page, test } from "@playwright/test";
import { newCompany } from "./setup";

const headers = { origin: "http://localhost:3100" };
const screen = (title: string) => `<!doctype html><html><head><title>${title}</title><meta name="viewport" content="width=390, initial-scale=1"></head><body><h1>${title} screen</h1><button>Go</button></body></html>`;

async function project(page: Page, id: string, name: string, files: [string, string][]) {
  const res = await page.request.post(`/api/workspaces/${id}/projects`, { headers, data: { name } });
  expect(res.ok()).toBe(true);
  const pid = (await res.json()).id as string;
  for (const [path, content] of files) expect((await page.request.put(`/api/workspaces/${id}/projects/${pid}/files`, { headers, data: { path, content, baseRevision: 0 } })).ok()).toBe(true);
  return pid;
}

test("a saved HTML prototype plays through a complete path, goes Back and restarts without leaving the gallery", async ({ page }) => {
  const c = await newCompany(page, { prefix: "Prototype", company: "Lake Club", template: /Just the head agent/ });
  const steps = [
    { screen: "screens/01-browse.html", action: "View details" },
    { screen: "screens/02-detail.html", action: "Save" },
    { screen: "screens/03-saved.html" },
  ];
  const headings = ["Browse walks", "Lake walk", "Lake walk saved"];
  const documents: [string, string][] = steps.map(({ screen }, i) => [
    screen, `<!doctype html><html><head><title>Lake Club</title><style>body{padding:32px}</style></head><body><h1>${headings[i]}</h1></body></html>`,
  ]);
  const pid = await project(page, c.id, "Lake Club", [["design/flow.json", JSON.stringify({ version: 1, steps })], ...documents]);
  await page.goto(`/w/${c.slug}/projects/${pid}`);
  await page.getByRole("button", { name: "Phone screens" }).click();
  const play = page.getByRole("button", { name: "Play prototype", exact: true });
  await play.click();
  const dialog = page.getByRole("dialog", { name: "Mobile prototype", exact: true });
  const control = (name: string) => dialog.getByRole("button", { name, exact: true });
  const at = async (i: number) => {
    await expect(dialog).toContainText(`${i + 1} / 3`);
    await expect(dialog.locator("iframe")).toHaveAttribute("sandbox", "");
    await expect(dialog.frameLocator("iframe").getByRole("heading", { name: headings[i], exact: true })).toBeVisible();
  };
  await at(0);
  await expect(dialog).toContainText("Design preview only");
  await expect(control("Back")).toBeDisabled();
  await control("View details").click();
  await at(1);
  await control("Back").click();
  await at(0);
  await control("View details").click();
  await control("Save").click();
  await at(2);
  await control("Back").click();
  await at(1);
  await control("Save").click();
  await control("Restart").click();
  await at(0);
  await control("Close").click();
  await expect(play).toBeVisible();
});

test("a project with app screens shows them in phone frames; a plain site doesn't offer them", async ({ page }) => {
  const c = await newCompany(page, { prefix: "Mobile", company: "Trail Club", template: /Just the head agent/ });
  const app = await project(page, c.id, "Trail app", [["screens/02-profile.html", screen("Profile")], ["screens/01-home.html", screen("Home")]]);
  const site = await project(page, c.id, "Plain site", [["index.html", "<h1>Hi</h1>"]]);

  await page.goto(`/w/${c.slug}/projects/${site}`);
  await expect(page.getByRole("heading", { name: "Plain site" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Phone screens" })).toHaveCount(0);

  await page.goto(`/w/${c.slug}/projects/${app}`);
  await page.getByRole("button", { name: "Phone screens" }).click();
  const gallery = page.getByRole("dialog", { name: "Phone screens" });
  await expect(gallery.getByRole("figure")).toHaveCount(2);
  await expect(gallery.getByRole("button", { name: "Play prototype" })).toHaveCount(0);
  // Centred, not stuck in the top-left corner.
  const box = (await gallery.boundingBox())!;
  expect(box.x).toBeGreaterThan(20);
  expect(box.y).toBeGreaterThan(20);
  // Tab goes from one thumbnail to the next, not into the screen inside it.
  await gallery.getByRole("button", { name: "Open Home full size" }).focus();
  await page.keyboard.press("Tab");
  await expect(gallery.getByRole("button", { name: "Open Profile full size" })).toBeFocused();
  await expect(gallery.getByRole("figure").nth(0)).toContainText("Home");
  await expect(gallery.getByRole("figure").nth(1)).toContainText("Profile");
  await expect(gallery.locator('iframe[title="Home screen"]')).toHaveAttribute("loading", "lazy");
  await expect(gallery.frameLocator('iframe[title="Home screen"]').getByRole("heading", { name: "Home screen" })).toBeVisible();
  await expect(gallery.getByRole("link", { name: "Download screens" })).toHaveAttribute("href", /download\.zip$/);
  await gallery.getByRole("button", { name: "Open Home full size" }).click();
  const full = page.getByRole("dialog", { name: "Home" });
  await expect(full.locator('iframe[title="Home screen, full size"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(full).toHaveCount(0);
  await expect(gallery).toBeVisible();
});

test("in chat, the preview opens on the screens and Ask for changes fills the message", async ({ page }) => {
  const c = await newCompany(page, { prefix: "MobileChat", company: "Quiz Club", template: /Just the head agent/ });
  const pid = await project(page, c.id, "Quiz app", [["index.html", "<h1>Site</h1>"], ["screens/01-home.html", screen("Home")]]);
  await page.goto(`/w/${c.slug}`);
  await page.getByRole("button", { name: "Preview" }).click();
  const panel = page.getByRole("region", { name: "Work preview" });
  await expect(panel.getByRole("figure")).toHaveCount(1);
  await expect(panel.getByLabel("Preview file")).toContainText("index.html");
  // A changed screen shows after Refresh.
  expect((await page.request.put(`/api/workspaces/${c.id}/projects/${pid}/files`, { headers, data: { path: "screens/01-home.html", content: screen("Home v2"), baseRevision: 1 } })).ok()).toBe(true);
  await panel.getByRole("button", { name: "Refresh preview" }).click();
  await expect(panel.frameLocator('iframe[title="Home screen"]').getByRole("heading", { name: "Home v2 screen" })).toBeVisible();
  await panel.getByRole("button", { name: "Ask for changes to Home" }).click();
  await expect(page.getByLabel("Message Nova")).toHaveValue(/^Please update screens\/01-home\.html in Quiz app: /);
});
