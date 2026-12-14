// A private, one-shot renderer for static sites. The backend supplies only a
// bounded, in-memory file set. No project directory, preview token or live URL.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const origin = "https://preview.invalid";
const fileURL = (name) => origin + "/" + name.split("/").map(encodeURIComponent).join("/");
const policy = [
  "sandbox", "default-src 'none'", "base-uri 'none'", "form-action 'none'",
  "style-src 'unsafe-inline' " + origin, "img-src data: " + origin, "font-src data: " + origin,
].join("; ");

async function render(browser, entry, files, viewport) {
  const context = await browser.newContext({
    viewport, javaScriptEnabled: false, serviceWorkers: "block", offline: true,
    acceptDownloads: false, reducedMotion: "reduce", deviceScaleFactor: 1,
  });
  try {
    const used = new Set();
    let blocked = false;
    context.setDefaultTimeout(3500);
    await context.route("**/*", async (route, request) => {
      const url = new URL(request.url());
      url.search = "";
      url.hash = "";
      const asset = files.get(url.href);
      const document = request.resourceType() === "document";
      if (!asset || request.method() !== "GET" || document !== (url.href === entry) ||
          !["document", "stylesheet", "font", "image"].includes(request.resourceType())) {
        blocked = true;
        return route.abort();
      }
      used.add(url.href);
      await route.fulfill({
        status: 200, contentType: asset.type, body: Buffer.from(asset.data, "base64"),
        headers: {
          "Content-Security-Policy": policy, "Referrer-Policy": "no-referrer",
          "X-Content-Type-Options": "nosniff", "Access-Control-Allow-Origin": "*",
          "X-DNS-Prefetch-Control": "off", "Cache-Control": "no-store",
        },
      });
    });
    const page = await context.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error" && /content security policy|failed to (?:load|decode)/i.test(msg.text())) blocked = true;
    });
    await page.goto(entry, { waitUntil: "load" });
    // Only this trusted probe runs through the browser protocol. No site scripts
    // run; dynamic shells and incomplete styles/images must not earn a pass.
    const metrics = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        missing: !document.body || !!document.querySelector("iframe,object,embed,video,canvas,base,meta[http-equiv=refresh i]") ||
          [...document.scripts].some((s) => !["application/json", "application/ld+json"].includes(s.type)) ||
          [...document.querySelectorAll('link[rel~="stylesheet"]')].some((s) => !s.sheet) ||
          [...document.images].some((img) => img.getBoundingClientRect().top < innerHeight && !img.naturalWidth) ||
          (!document.body.innerText.trim() && !document.querySelector("img, svg")),
        overflowPx: Math.max(0, document.documentElement.scrollWidth - innerWidth, document.body?.scrollWidth - innerWidth),
      };
    });
    if (metrics.missing || blocked || page.url() !== entry) throw new Error("Incomplete static page");
    const png = await page.screenshot({ type: "png", fullPage: false, animations: "disabled", timeout: 3500 });
    if (blocked || page.url() !== entry || png.length > 5 * 1024 * 1024) throw new Error("Incomplete capture");
    return { shot: { ...viewport, overflowPx: metrics.overflowPx, mime: "image/png", data: png.toString("base64") }, used };
  } finally {
    await context.close();
  }
}

async function main() {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of process.stdin) {
    bytes += chunk.length;
    if (bytes > 12 * 1024 * 1024) throw new Error("Preview too large");
    chunks.push(chunk);
  }
  const snapshot = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const entry = fileURL(snapshot.entry);
  const files = new Map(snapshot.files.map((f) => [fileURL(f.path), f]));
  const home = await mkdtemp(join(tmpdir(), "nova-review-"));
  let browser;
  try {
    browser = await chromium.launch({
      channel: "chrome", headless: true, chromiumSandbox: true, timeout: 6000,
      env: { HOME: home, USERPROFILE: home, TMPDIR: home, TEMP: home, TMP: home, XDG_CONFIG_HOME: home, XDG_CACHE_HOME: home,
        ...(process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : {}) },
      args: ["--disable-background-networking", "--disable-component-update", "--disable-extensions",
        "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND", "--disable-gpu"],
    });
    const phone = await render(browser, entry, files, { width: 390, height: 844 });
    const desktop = await render(browser, entry, files, { width: 1440, height: 900 });
    for (const path of snapshot.changed) {
      const url = fileURL(path);
      if (!phone.used.has(url) && !desktop.used.has(url)) throw new Error("Unused change");
    }
    process.stdout.write(JSON.stringify([phone.shot, desktop.shot]));
  } finally {
    await browser?.close();
    await rm(home, { recursive: true, force: true });
  }
}

main().catch((error) => {
  // No output from the page, stack traces, filenames or environment values.
  const reason = ["Incomplete static page", "Incomplete capture", "Unused change", "Preview too large"].includes(error.message)
    ? error.message : ["EPERM", "EACCES", "ENOENT"].includes(error.code) ? error.code : "Worker unavailable";
  process.stderr.write(reason + "\n");
  process.exitCode = 1;
});
