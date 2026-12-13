import { expect, test } from "@playwright/test";

test("the scroll workspace keeps project chat and three capability demos", async ({ page }) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("heading", {level: 1})).toHaveText(/Make anything\s+with\s+Agent Company/);
  await expect(page.getByRole("link", {name: "Create your team"}).first()).toHaveAttribute("href", "/sign-up");
  await page.getByRole("button", {name: "Nova, Team lead"}).click();
  await expect(page.locator(".kh-dock-link")).toHaveAttribute("href", "#product");
  await page.locator(".kh-dock-link").click();
  await expect(page).toHaveURL(/#product$/);
  const capabilities = page.getByRole("region", {name: "What are we making?"});
  const tablist = capabilities.getByRole("tablist");
  await expect(tablist).toHaveAttribute("aria-orientation", "vertical");
  await expect(tablist.getByRole("tab")).toHaveText(["Project chat", "Websites", "Motion graphics", "Mobile apps"]);
  await expect(tablist.getByRole("tab", {name: /^(Images|Project edits|Video editing)$/})).toHaveCount(0);
  await expect(capabilities.getByRole("tab", {name: "Project chat"})).toHaveAttribute("aria-selected", "true");
  await expect(capabilities.getByText("Team progress")).toBeAttached();
  await expect(capabilities.getByText("First pass is ready.", {exact:false})).toBeAttached();
  await capabilities.getByRole("tabpanel", {name: "Project chat"}).getByRole("button", {name: "Website preview", exact: true}).click();
  await expect(capabilities.getByRole("tab", {name: "Websites"})).toHaveAttribute("aria-selected", "true");
  await expect(capabilities.getByRole("tabpanel", {name: "Websites"})).toBeFocused();
  const web = capabilities.frameLocator("iframe[title='Slice Rush pizza website']");
  await expect(web.getByRole("heading", {level: 1})).toHaveText(/Hot pies.\s*No shortcuts./);
  await expect(web.locator("script, svg, canvas")).toHaveCount(0);
  const heroPhoto = web.getByRole("img", {name: /Margherita pizza with fresh basil/});
  await expect(heroPhoto).toBeVisible();
  await expect.poll(() => heroPhoto.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(web.locator(".dish-photo img")).toHaveCount(3);
  await web.getByRole("link", {name:"See the menu"}).click();
  await expect(web.getByRole("heading", {name:"The pies."})).toBeVisible();
  await expect(capabilities.getByRole("link", {name:"Open the full website"})).toHaveAttribute("href","/workbench/slice-rush.html");
  await capabilities.getByRole("tab", {name: "Motion graphics"}).click();
  await expect(page.locator("video")).toHaveCount(0);
  await capabilities.getByRole("button", {name: "Watch the Agent Company product explainer"}).click();
  await expect(page.locator("video")).toHaveCount(1);
  await expect(page.locator("video")).toHaveAttribute("src", "/workbench/agent-company-explainer.mp4");
  await capabilities.getByRole("tab", {name: "Motion graphics"}).press("ArrowDown");
  await expect(capabilities.getByRole("tab", {name: "Mobile apps"})).toBeFocused();
  await expect(capabilities.getByRole("tab", {name: "Mobile apps"})).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("video")).toHaveCount(0);
  await page.goto("/#mobile-apps");
  await expect(capabilities.getByRole("tab", {name: "Mobile apps"})).toHaveAttribute("aria-selected", "true");
  const app = capabilities.getByRole("region", {name: "Mobile app designs"});
  await expect(app.getByRole("group", {name: "Pick an example"}).getByRole("button")).toHaveCount(5);
  await app.getByRole("button", {name: "Pizza delivery"}).click();
  await expect(app.getByRole("img", {name: "Slice Rush mobile app design"})).toBeVisible();
  await app.getByRole("button", {name: "Next example"}).press("ArrowRight");
  await expect(app.getByRole("img", {name: "Mint Dental mobile app design"})).toBeVisible();
  await expect(capabilities.getByRole("heading", {level: 3})).toHaveCount(1);
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.getByRole("region", {name: "Mission Room"})).toHaveCount(0);
  await expect(page.locator("#team, a[href='#team']")).toHaveCount(0);
  await expect(page.getByRole("heading", {name: "Who does the work?"})).toHaveCount(0);
  await expect(page.getByRole("heading", {name: "Have questions?"})).toBeVisible();
  expect(errors).toEqual([]);
});

test("the Workbench's mobile tabs fit in a keyboard-accessible grid", async ({ page }) => {
  await page.setViewportSize({width: 320, height: 760});
  await page.emulateMedia({reducedMotion: "reduce"});
  await page.goto("/#image-generation");
  const workbench = page.getByRole("region", {name: "What are we making?"});
  const list = workbench.getByRole("tablist");
  const chat = list.getByRole("tab", {name: "Project chat"});
  const websites = list.getByRole("tab", {name: "Websites"});
  const motion = list.getByRole("tab", {name: "Motion graphics"});
  const apps = list.getByRole("tab", {name: "Mobile apps"});
  await expect(list).toHaveAttribute("aria-orientation", "horizontal");
  await expect(chat).toHaveAttribute("aria-selected", "true");
  const positions = await list.getByRole("tab").evaluateAll(tabs => tabs.map(tab => tab.getBoundingClientRect().top));
  expect(positions).toEqual([positions[0], positions[0], positions[2], positions[2]]);
  expect(positions[2]).toBeGreaterThan(positions[0]);
  await chat.press("ArrowRight");
  await expect(websites).toBeFocused();
  await expect(websites).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/#full-stack$/);
  await websites.press("End");
  await expect(apps).toBeFocused();
  await apps.press("ArrowRight");
  await expect(chat).toBeFocused();
  await expect(chat).toHaveAttribute("aria-selected", "true");
  await expect(motion).toHaveAttribute("tabindex", "-1");
  const heroImages = page.getByRole("navigation", {name: "What you can make"}).getByRole("link", {name: "Images"});
  await expect(heroImages).toHaveAttribute("href", "#product");
  await page.getByRole("button", {name: "Lina, Images"}).click();
  await expect(page.locator(".kh-dock-link")).toHaveAttribute("href", "#product");
});

test("the footer links to Privacy and Terms, and both pages open", async ({ page }) => {
  await page.goto("/");
  const legal = page.getByRole("navigation", { name: "Legal" });
  await legal.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1, name: "Terms" })).toBeVisible();
});

test("benefits replace the old Team section without hiding content in reduced motion", async ({ page }) => {
  await page.emulateMedia({reducedMotion: "reduce"});
  await page.goto("/#benefits");
  const benefits = page.getByRole("region", {name: "Here are the benefits you get"});
  await expect(benefits.getByRole("listitem")).toHaveCount(4);
  const branch = benefits.locator(".cb-branch img");
  await branch.scrollIntoViewIfNeeded();
  await expect.poll(() => branch.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(benefits.locator(".cb-portrait img")).toHaveCount(5);
  for (const title of ["Brief it once", "Stop chasing handoffs", "Keep the work together", "Decide what ships"]) {
    await expect(benefits.getByRole("heading", {name:title})).toBeVisible();
  }
  await expect(benefits).not.toHaveAttribute("data-cb-motion", "on");
});

test("FAQ presents the five product answers as a readable conversation", async ({ page }) => {
  await page.emulateMedia({reducedMotion: "reduce"});
  await page.goto("/#faq");
  const faq = page.getByRole("region", {name: "Have questions?"});
  await expect(faq.locator("dt")).toHaveCount(5);
  await expect(faq.locator("dd")).toHaveCount(5);
  await expect(faq.getByText("Yes. You can explore the examples on this page without signing in.", {exact: false})).toBeVisible();
  await expect(faq.locator("#about")).toContainText("Can teammates use different AI models?");
});

test("the landing footer uses working navigation and the existing signup route", async ({ page }) => {
  await page.emulateMedia({reducedMotion: "reduce"});
  await page.goto("/#early-access");
  const footer = page.getByRole("contentinfo");
  await expect(page.getByRole("heading", {name: "Build your AI team."})).toBeVisible();
  await expect(footer.getByRole("link", {name: "Create your team"})).toHaveAttribute("href", "/sign-up");
  await expect(footer.locator(".cf-companion img")).toHaveCount(5);
  await footer.getByRole("link", {name: "Benefits", exact: true}).click();
  await expect(page).toHaveURL(/#benefits$/);
  await footer.getByRole("link", {name: "Back to top"}).click();
  await expect(page).toHaveURL(/#top$/);
});
