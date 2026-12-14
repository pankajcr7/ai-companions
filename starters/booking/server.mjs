// Standalone teaching app. No project loaders, provider clients or external database.
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";

const slots = ["09:00", "10:30", "13:00", "14:30", "16:00", "17:30"];
const headers = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

function openStore(path) {
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY,
        owner TEXT NOT NULL CHECK (owner IN ('alex','sam')),
        slot_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        cancelled_at TEXT,
        CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
      ) STRICT;
      CREATE UNIQUE INDEX IF NOT EXISTS one_active_booking
        ON bookings(slot_id) WHERE status = 'confirmed';
    `);
    const active = db.prepare("SELECT id, owner, slot_id AS slotId, status FROM bookings WHERE status = 'confirmed' ORDER BY slot_id");
    // SQLite arbitrates a claim in one statement, even if both guests saw an open slot.
    const insert = db.prepare(`
      INSERT INTO bookings (owner, slot_id) VALUES (?, ?)
      ON CONFLICT(slot_id) WHERE status = 'confirmed' DO NOTHING
      RETURNING id, slot_id AS slotId, status
    `);
    const cancel = db.prepare(`
      UPDATE bookings SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP
      WHERE id = ? AND owner = ? AND status = 'confirmed'
      RETURNING id, slot_id AS slotId, status
    `);
    return {
      list(owner) {
        const rows = active.all();
        return {
          owner,
          slots: slots.map((id) => ({ id, available: !rows.some((r) => r.slotId === id) })),
          bookings: rows.filter((r) => r.owner === owner).map(({ id, slotId, status }) => ({ id, slotId, status })),
        };
      },
      book: (owner, slot) => insert.get(owner, slot),
      cancel: (owner, id) => cancel.get(id, owner),
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

async function handle(req, res, origin, assets, store) {
  const json = (code, value) => res.writeHead(code, { ...headers, "Content-Type": "application/json" }).end(JSON.stringify(value));
  const reject = (code, error) => json(code, { error });
  const { method, url, headers: request } = req;
  if ("http://" + request.host !== origin || (request.origin !== undefined && request.origin !== origin)) {
    return reject(403, "Use the local demo address.");
  }
  const asset = assets.get(url);
  if (method === "GET" && asset) {
    return res.writeHead(200, { ...headers, "Content-Type": asset.type + "; charset=utf-8" }).end(asset.bytes);
  }
  const cancellation = /^\/api\/bookings\/([1-9]\d{0,14})$/.exec(url);
  if (url !== "/api/bookings" && !cancellation) return reject(404, "Not found.");
  // Deliberately simulated identities, not a login. Never accept an owner in the body.
  const owner = request["x-demo-owner"];
  if (owner !== "alex" && owner !== "sam") return reject(401, "Choose a demo guest.");
  if (method === "GET" && !cancellation) return json(200, store.list(owner));
  if (request.origin !== origin) return reject(403, "Open the demo on this computer.");
  if (method === "POST" && !cancellation) {
    if (request["content-type"]?.split(";")[0].trim() !== "application/json") return reject(415, "Send JSON.");
    if (!request["content-length"] || Number(request["content-length"]) > 512) return reject(413, "Send a small slot selection.");
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    let input;
    try { input = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
    catch { return reject(400, "Invalid JSON."); }
    if (!input || !slots.includes(input.slotId) || Object.keys(input).length !== 1) return reject(400, "Choose a listed slot.");
    const booking = store.book(owner, input.slotId);
    return booking ? json(201, { booking }) : reject(409, "That time is already booked.");
  }
  if (method === "DELETE" && cancellation) {
    const booking = store.cancel(owner, Number(cancellation[1]));
    return booking ? json(200, { booking }) : reject(404, "No active booking for this guest.");
  }
  return reject(405, "Method not allowed.");
}

/** One private temporary database per run. Restart reopens it; close removes it. */
export async function startBookingDemo() {
  const assets = new Map();
  for (const [url, file, type] of [
    ["/", "index.html", "text/html"], ["/booking.mjs", "booking.mjs", "text/javascript"], ["/booking.css", "booking.css", "text/css"],
  ]) {
    assets.set(url, { type, bytes: await readFile(new URL(file, import.meta.url)) });
  }
  const directory = await mkdtemp(join(tmpdir(), "nova-booking-"));
  const databasePath = join(directory, "demo.sqlite");
  let store, server, url, closed = false;
  async function listen() {
    store = openStore(databasePath);
    server = createServer({ requestTimeout: 8000, headersTimeout: 5000 }, (req, res) => {
      handle(req, res, url, assets, store).catch(() => {
        if (!res.headersSent) res.writeHead(500, headers).end("Could not complete the request.");
        else res.destroy();
      });
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    url = "http://127.0.0.1:" + server.address().port;
  }
  async function stop() {
    if (server?.listening) {
      const done = once(server, "close");
      server.close();
      server.closeAllConnections();
      await done;
    }
    store?.close();
    store = undefined;
  }
  async function close() {
    if (closed) return;
    closed = true;
    try { await stop(); }
    finally { await rm(directory, { recursive: true, force: true }); }
  }
  try { await listen(); }
  catch (error) { await close(); throw error; }
  return {
    get url() { return url; },
    databasePath,
    async restart() {
      if (closed) throw new Error("Demo already closed.");
      await stop();
      try { await listen(); }
      catch (error) { await close(); throw error; }
    },
    close,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const demo = await startBookingDemo();
  console.log("Booking demo: " + demo.url + "\nSimulated guests only. Press Ctrl+C to stop and delete demo data.");
  const shutdown = async () => {
    try { await demo.close(); }
    catch { console.error("Temporary demo cleanup failed."); process.exitCode = 1; }
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}
