// Run from the repository root: node --test starters/booking/booking.test.mjs
// Only the fixed, local starter runs. No companion output, workspace DB or account is used.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { startBookingDemo } from "./server.mjs";

const slotId = "09:00";
const path = "/api/bookings";

async function start(t) {
  const demo = await startBookingDemo();
  const file = demo.databasePath;
  t.after(async () => {
    await demo.close();
    assert.equal(existsSync(file), false, "A closed demo must remove its disposable database");
  });
  assert.ok(realpathSync(file).startsWith(realpathSync(tmpdir()) + sep), "Use only the starter's temporary database");
  return demo;
}

function origin(demo) {
  assert.match(demo.url, /^http:\/\/127\.0\.0\.1:[1-9]\d*$/);
  return demo.url; // restart() can choose a different port.
}

// Check persisted state independently of the page and the API's JSON.
function rows(demo) {
  const db = new DatabaseSync(demo.databasePath, { readOnly: true });
  try {
    return db.prepare("SELECT id, owner, slot_id AS slotId, status FROM bookings ORDER BY id").all().map((row) => ({ ...row }));
  } finally {
    db.close();
  }
}

async function request(demo, guest, method = "GET", options = {}) {
  const url = origin(demo);
  const response = await fetch(url + path + (options.id ? "/" + options.id : ""), {
    method,
    headers: {
      ...(guest && { "X-Demo-Owner": guest }),
      ...(method !== "GET" && !options.skipOrigin && { Origin: url }),
      ...(method === "POST" && { "Content-Type": "application/json" }),
    },
    body: method === "POST" ? JSON.stringify({ slotId: options.slotId ?? slotId }) : undefined,
    signal: AbortSignal.timeout(4_000),
    redirect: "error",
  });
  return { status: response.status, data: await response.json() };
}

async function listing(demo, guest, available, ids) {
  const { status, data } = await request(demo, guest);
  assert.equal(status, 200);
  assert.equal(data.owner, guest);
  assert.equal(data.slots.find((slot) => slot.id === slotId)?.available, available);
  assert.deepEqual(data.bookings.map((b) => [b.id, b.slotId, b.status]), ids.map((id) => [id, slotId, "confirmed"]));
}

test("invalid requests cannot create a booking", async (t) => {
  const demo = await start(t);
  const rejected = [
    await request(demo, undefined, "POST"),
    await request(demo, "alex", "POST", { slotId: "25:00" }),
    await request(demo, "sam", "POST", { skipOrigin: true }),
  ];
  assert.deepEqual(rejected.map((reply) => reply.status), [401, 400, 403]);
  assert.deepEqual(rows(demo), []);
});

test("two runs keep separate databases and closing one leaves the other untouched", async (t) => {
  const first = await start(t);
  const second = await start(t);
  assert.notEqual(first.databasePath, second.databasePath);
  assert.equal((await request(first, "alex", "POST")).status, 201);
  await listing(second, "alex", true, []);
  assert.equal((await request(second, "sam", "POST")).status, 201);
  await first.close();
  assert.equal(existsSync(first.databasePath), false);
  const saved = rows(second);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].owner, "sam");
  await listing(second, "sam", false, [saved[0].id]);
});

test("two guests racing for the same slot get one confirmation; only its guest can release it", async (t) => {
  const demo = await start(t);
  const guests = ["alex", "sam"];
  const replies = await Promise.all(guests.map((guest) => request(demo, guest, "POST")));
  assert.deepEqual(replies.map((r) => r.status).sort(), [201, 409]);
  const winner = replies.findIndex((r) => r.status === 201);
  const owner = guests[winner];
  const other = guests[1 - winner];
  const { id } = replies[winner].data.booking;
  const reservation = { id, owner, slotId, status: "confirmed" };
  await listing(demo, owner, false, [id]);
  await listing(demo, other, false, []);
  assert.equal((await request(demo, other, "DELETE", { id })).status, 404);
  assert.deepEqual(rows(demo), [reservation]);
  assert.equal((await request(demo, owner, "DELETE", { id })).status, 200);
  assert.equal((await request(demo, owner, "DELETE", { id })).status, 404);
  await listing(demo, owner, true, []);
  const rebooked = await request(demo, other, "POST");
  assert.equal(rebooked.status, 201);
  assert.notEqual(rebooked.data.booking.id, id);
  assert.deepEqual(rows(demo), [
    { ...reservation, status: "cancelled" },
    { id: rebooked.data.booking.id, owner: other, slotId, status: "confirmed" },
  ]);
});

// Chrome is offline. Route only requests to this exact loopback origin through
// Playwright's HTTP client; use the starter's real HTML, scripts, CSS and API.
test("Chrome: reserve, reject a stale duplicate, restart, recover as the same guest and cancel", { timeout: 45_000 }, async (t) => {
  const { chromium, expect } = createRequire(new URL("../../frontend/package.json", import.meta.url))("@playwright/test");
  const demo = await start(t);
  const dbFile = demo.databasePath;
  const home = mkdtempSync(join(tmpdir(), "booking-chrome-"));
  const errors = [];
  let browser;
  try {
    browser = await chromium.launch({
      channel: "chrome", chromiumSandbox: true, headless: true, timeout: 10_000,
      env: {
        HOME: home, TMPDIR: home, TEMP: home, TMP: home, USERPROFILE: home, XDG_CONFIG_HOME: home, XDG_CACHE_HOME: home,
        ...(process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : {}),
      },
      args: ["--disable-background-networking", "--disable-component-update", "--disable-sync", "--disable-extensions", "--host-resolver-rules=MAP * ~NOTFOUND"],
    });
    async function open(guest, viewport) {
      const base = origin(demo);
      const context = await browser.newContext({ viewport, offline: true, serviceWorkers: "block", acceptDownloads: false });
      context.setDefaultTimeout(5_000);
      await context.route("**/*", async (route) => {
        if (new URL(route.request().url()).origin !== base) {
          errors.push("Unexpected request outside the local demo");
          return route.abort();
        }
        const response = await route.fetch({ maxRedirects: 0, timeout: 4_000 });
        await route.fulfill({ response });
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      const button = (name) => page.getByRole("button", { name, exact: true });
      const book = button("Book " + slotId);
      const cancel = button("Cancel " + slotId);
      const status = page.getByRole("status");
      const select = page.getByRole("combobox", { name: "Demo guest" });
      const hit = async (method, action, suffix = "") => {
        const [reply] = await Promise.all([
          page.waitForResponse((r) => r.url() === base + path + suffix && r.request().method() === method),
          action(),
        ]);
        return reply;
      };
      await hit("GET", () => page.goto(base));
      await expect(book).toBeVisible();
      await expect(select).toHaveValue("alex");
      if (guest === "sam") {
        const reply = await hit("GET", () => select.selectOption(guest));
        assert.equal(reply.status(), 200);
        assert.equal(reply.request().headers()["x-demo-owner"], guest);
        await expect(select).toBeEnabled();
      }
      return { context, book, cancel, status, hit };
    }

    // Two tabs deliberately see the same free time before either guest books.
    const desktop = { width: 1280, height: 900 };
    const phone = { width: 390, height: 844 };
    const alex = await open("alex", desktop);
    const sam = await open("sam", phone);
    await expect(alex.book).toBeEnabled();
    await expect(sam.book).toBeEnabled();
    const saved = await sam.hit("POST", () => sam.book.click());
    assert.equal(saved.status(), 201);
    // Verify the committed reservation through a separate HTTP read, not the POST payload.
    const current = await request(demo, "sam");
    assert.equal(current.data.bookings.length, 1);
    const { id } = current.data.bookings[0];
    assert.ok(Number.isSafeInteger(id) && id > 0);
    const reservation = { id, slotId, owner: "sam", status: "confirmed" };
    await expect(sam.status).toHaveText("09:00 booked for Sam.");
    await expect(sam.cancel).toBeVisible();
    await expect(sam.book).toBeDisabled();
    assert.deepEqual(rows(demo), [reservation]);

    const duplicate = await alex.hit("POST", () => alex.book.click());
    assert.equal(duplicate.status(), 409);
    await expect(alex.status).toHaveText("09:00 is already booked. Choose another time.");
    await expect(alex.book).toBeDisabled();
    await expect(alex.cancel).toHaveCount(0);
    assert.deepEqual(rows(demo), [reservation]);
    await Promise.all([sam.context.close(), alex.context.close()]);

    // No previous tab, cookies, shared JS state, server or database connection.
    await demo.restart();
    assert.equal(demo.databasePath, dbFile);
    assert.deepEqual(rows(demo), [reservation]);
    const fresh = await open("sam", desktop);
    await expect(fresh.cancel).toBeVisible();
    await expect(fresh.book).toBeDisabled();
    await listing(demo, "sam", false, [id]);
    await listing(demo, "alex", false, []);

    const released = await fresh.hit("DELETE", () => fresh.cancel.click(), "/" + id);
    assert.equal(released.status(), 200);
    await listing(demo, "sam", true, []);
    await expect(fresh.status).toHaveText("09:00 cancelled.");
    await expect(fresh.cancel).toHaveCount(0);
    await expect(fresh.book).toBeEnabled();
    await fresh.context.close();
    await demo.restart();
    assert.equal(demo.databasePath, dbFile);
    await listing(demo, "sam", true, []);
    assert.deepEqual(rows(demo), [{ ...reservation, status: "cancelled" }]);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    rmSync(home, { recursive: true, force: true });
  }
});
