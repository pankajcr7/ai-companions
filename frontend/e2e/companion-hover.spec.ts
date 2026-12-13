import { expect, test } from "@playwright/test";

const paths = [
  { url: "/", target: ".kh-slot-nova .kh-agent" },
  { url: "/sign-in", target: ".au-avatar.au-nova" },
  { url: "/sign-up", target: ".au-avatar.au-nova" },
] as const;

for (const { url, target } of paths) {
  test(`the companion hops once without moving its hit area on ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1050 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route("**/api/me", (route) => route.fulfill({ status: 401, json: {} }));
    await page.route("**/api/auth-config", (route) => route.fulfill({ json: { google: false } }));
    await page.goto(url);
    const hitbox = page.locator(target);
    await hitbox.scrollIntoViewIfNeeded();
    if (url === "/") {
      await expect(page.locator(".kh-hero")).toHaveAttribute("data-kh-entered", "true");
      await hitbox.locator("xpath=..").evaluate(async (el) => {
        await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
      });
    }
    const initial = await hitbox.boundingBox();
    expect(initial).not.toBeNull();
    await hitbox.hover();
    await expect(hitbox).toHaveAttribute("data-companion-hopping", "true");
    const portrait = hitbox.locator("[data-companion-hop]");
    const jumps = await portrait.evaluate((el) => el.getAnimations().map((a) => {
      const styles = (a.effect as KeyframeEffect).getKeyframes();
      return Math.min(...styles.map((k) => new DOMMatrix(String(k.transform)).m42));
    }));
    expect(jumps).toHaveLength(1);
    expect(jumps[0]).toBeLessThan(-10);
    expect(await hitbox.boundingBox()).toEqual(initial);
    // The landing pose finishes even when the pointer has already moved away.
    await page.mouse.move(3, 3);
    await expect(hitbox).toHaveAttribute("data-companion-hopping", "true");
    await expect(hitbox).not.toHaveAttribute("data-companion-hopping", "true");
    await expect(portrait).toHaveCSS("transform", "none");

    await hitbox.hover();
    await expect(hitbox).toHaveAttribute("data-companion-hopping", "true");
    await expect(hitbox).not.toHaveAttribute("data-companion-hopping", "true");
    await expect(portrait).toHaveCSS("transform", "none");
  });
}

test("the hero hop works on keyboard focus and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const companion = page.getByRole("button", { name: "Rhea, Video" });
  await page.getByRole("link", { name: "Explore capabilities" }).focus();
  await page.keyboard.press("Tab");
  await expect(companion).toBeFocused();
  await expect(companion).toHaveAttribute("data-companion-hopping", "true");
  await expect(companion).toHaveAttribute("aria-pressed", "false");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(companion.locator("[data-companion-hop]")).toHaveCSS("transform", "none");
  await expect(companion).not.toHaveAttribute("data-companion-hopping", "true");
  await page.mouse.move(3, 3);
  await companion.hover();
  await expect(companion).not.toHaveAttribute("data-companion-hopping", "true");
  await expect(companion.locator("[data-companion-hop]")).toHaveCSS("transform", "none");
});
