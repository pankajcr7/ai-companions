# Sunroom: a local booking example

This standalone starter shows one complete path through a browser, a Node HTTP API and a file-backed SQLite database. The six slots are for a single fictional studio day. There are no real reservations, payments or messages.

## Run

From the repository root:

```sh
node starters/booking/server.mjs
```

Use Node 22.13+ with `node:sqlite` available (tested on 22.23.2; an experimental SQLite warning is normal on that version). No package installation or project setup is required. Open the exact `http://127.0.0.1:…` address it prints. It chooses an unused port and does not listen on the LAN.

1. Open the page in two tabs. Leave Alex selected in the first. Switch the second to Sam.
2. Book **09:00** as Sam. The session appears under **My bookings**.
3. Without refreshing Alex’s tab, try the same time there. The server rejects the stale choice, and the page reloads availability.
4. Open the address in a fresh window and select Sam. Cancel the booking. Alex can now refresh and book that time.

**Ctrl+C** stops the demo and removes this run’s private temporary directory. Every new CLI launch starts empty. A forced termination may leave a temporary directory behind. The restart test below closes and reopens both the server and SQLite connection against the same file before cleanup.

## Check the result

With the repository's frontend Playwright dependency and Google Chrome already installed:

```sh
node --test starters/booking/booking.test.mjs
```

The tests use independent disposable databases. They exercise competing requests, ownership filtering and cancellation, then drive the browser against the actual local UI and check SQLite rows independently. They never run a companion's generated code or connect to the workspace database.

## Contract and limits

- `GET /api/bookings` returns availability and the selected demo guest's confirmed bookings. Each API call names a simulated guest using `X-Demo-Owner: alex` or `sam`. The guest selector deliberately impersonates either identity. **This is not authentication.**
- `POST /api/bookings` accepts just a listed time, e.g. `{"slotId":"09:00"}`. A partial unique index permits only one confirmed booking per slot, so two requests cannot both succeed. The loser gets HTTP 409.
- `DELETE /api/bookings/:id` updates only an active row for that guest. It records the cancellation, releases the slot, and returns 404 for other guests or repeated cancellation. Writes require an exact same-origin request.
- This is a one-day, local example. Never expose it as a public service. Real bookings need authenticated identities, authorization, durable managed storage, time zones and operational safeguards. Passing these checks does not verify other apps or change Nova's review status.
