# Emergency Backend — Offline Emergency Reporting System

Backend service for the offline emergency reporting system described in the
project PRD. Built as a standalone **Node.js + Express + WebSocket + SQLite**
service (no Electron) so it can sit behind any dashboard frontend.

This repo is being built **module by module**. This is **Module 1**.

## Module 1 — Project Scaffolding + Database Layer

What's included:

- Express app skeleton with a `/health` endpoint
- SQLite database (via `better-sqlite3`) with the full schema from the PRD:
  `nodes`, `emergency_reports`, `message_logs`, `delivery_metrics`, `sync_queue`
- A model/query layer for each table (no raw SQL needed elsewhere in the app)
- Config loaded from environment variables

## Module 2 — Packet Ingestion + Simulator

What's included:

- `ingestPacket()` — the single pipeline every packet goes through: validate
  → duplicate check → store report → log event → record delivery metrics →
  queue for cloud sync → emit an event for other modules to react to.
- Packet validation against the PRD's form fields (Section 9) and packet
  structure (Section 10), including type/priority enums and the 1–15
  people-count range.
- A **simulator** that generates realistic fake packets on an interval (no
  hardware required), including occasional intentional duplicates so you can
  see duplicate detection working.
- A **real serial listener** (`serialport`-based) with the exact same
  pipeline, so switching from simulated to real ESP32 hardware later is just
  one env var (`INGESTION_MODE=serial`) — no code changes.
- Temporary `/debug/*` routes to inspect what's been ingested via curl,
  until the real API layer (Module 4) exists.

## Module 3 — Real REST API Layer

What's included:

- Full `/api` layer replacing the Module 2 `/debug/*` routes:
  - `GET /api/reports` — list + filter (`status`, `priority`, `emergencyType`,
    `verificationStatus`) + pagination (`limit`, `offset`), always
    CRITICAL-first
  - `GET /api/reports/:id`, `GET /api/reports/by-message/:messageId`
  - `GET /api/reports/:id/journey` — the report plus its full message log
    trail and delivery metrics in one call (the "packet journey tracker")
  - `PATCH /api/reports/:id/status` — drive the Reported → Received →
    Acknowledged → Resolved lifecycle
  - `PATCH /api/reports/:id/verification` — drive the Unverified → Verified
    → Assigned → In Progress → Resolved workflow
  - `PATCH /api/reports/:id/assign` — assign a report to a responder
  - `GET /api/nodes`, `GET /api/nodes/:nodeId`, `PATCH /api/nodes/:nodeId`
    (status and/or battery level)
  - `GET /api/logs/message/:messageId`, `GET /api/logs/recent`
  - `GET /api/metrics`, `GET /api/metrics/message/:messageId`
  - `POST /api/ingest` — the same ingestion pipeline as the simulator/serial
    listener, exposed as an endpoint (manual testing, or a coordinator
    logging a phone-reported emergency)
  - `GET /api` — lists all available endpoints
- Every write (status change, verification change, assignment, node update)
  is queued into `sync_queue`, matching the offline-first design from
  Workflow.md — nothing is wired to drain that queue yet (future module).
- Every write also emits an event (`report:updated`, `node:updated`) on the
  shared event bus, ready for the WebSocket module to pick up.
- A centralized JSON error handler, so malformed request bodies or unexpected
  errors always come back as JSON instead of Express's default HTML page.

## Module 4 — WebSocket Real-Time Layer

What's included:

- A WebSocket server at `ws://localhost:4000/ws`, sharing the same HTTP
  server and port as the REST API (Express handles `/api/*`, `ws` handles
  the upgrade at `/ws`).
- On connect, each client immediately gets an `INIT` snapshot (recent
  reports + all nodes) so the dashboard has something to render before any
  live event arrives.
- Every event already being emitted on the internal event bus (Modules 2–3)
  is now broadcast live to all connected clients as JSON:
  `report:new`, `report:updated`, `node:updated`, `packet:duplicate`,
  `packet:invalid`.
- A **node health monitor** — a background sweep that flips a node to
  `OFFLINE` if it's gone quiet longer than `NODE_OFFLINE_THRESHOLD_MS`, and
  broadcasts that as a `node:updated` event. Previously a node only ever
  became "stale" silently; now it's a real-time signal.
- Dead-connection cleanup via WebSocket ping/pong heartbeats, so a sleeping
  laptop or dropped Wi-Fi doesn't leave zombie connections around.
- A fix worth calling out: SQLite's `CURRENT_TIMESTAMP` is UTC with **no
  timezone marker**, which JavaScript's `Date` would otherwise silently
  interpret as local time. `src/utils/time.js` normalizes this before any
  "how long ago was this" comparison — without it, the node health monitor
  would misbehave by exactly your server's UTC offset (verified in testing:
  in IST that's +5:30, enough to mark every node OFFLINE immediately).

## Module 5 — Analytics Aggregations

What's included — `/api/analytics/*`, covering Workflow.md's Real-Time and
Historical Analytics panels:

- `GET /api/analytics/summary` — active/critical/resolved totals, people
  affected, nodes online vs total
- `GET /api/analytics/distribution` — counts by emergency type, priority,
  status, and verification status
- `GET /api/analytics/response-times` — sample size, avg/min/max duration
  for Received→Acknowledged, Acknowledged→Resolved, and Received→Resolved
- `GET /api/analytics/delivery` — delivery success rate, avg latency, avg
  hop count, total duplicates, avg packet size
- `GET /api/analytics/hotspots?limit=10` — locations generating the most
  reports (and how many are critical)
- `GET /api/analytics/trend?bucket=hour|day&sinceHours=24` — report volume
  over time, bucketed
- `GET /api/analytics/peak-hours` — report volume by hour-of-day (0–23,
  zero-filled so charts don't have gaps)
- `GET /api/analytics/nodes` — per-node reliability: reports originated,
  duplicates observed
- `GET /api/analytics/flags` — frequency of the elderly/disability and
  immediate-rescue flags (PRD 6.7)

Two things worth calling out:

- **Response time math runs inside SQLite** (`julianday()` differences),
  not in JS. Both timestamps being compared are SQLite-native UTC strings,
  so this sidesteps the local-timezone misparse that JS's `Date` would
  introduce (the same class of bug fixed in Module 4's `time.js`).
- **Node reliability uses `COUNT(DISTINCT report_id)`** rather than a plain
  `COUNT`, because a single report can have more than one `delivery_metrics`
  row (the original delivery, plus one per duplicate attempt) — a naive
  `COUNT` through that JOIN would inflate the reports-originated number by
  however many duplicates each node's messages picked up.

Every query in this module was verified against a real seeded SQLite
database (via Python's built-in `sqlite3`) before shipping — not just
syntax-checked — including cross-checking the `julianday` math against
Python's own datetime arithmetic and the JOIN behavior against a manual
`COUNT`, both of which matched exactly.

## Module 6 — PDF/CSV Export

What's included — `/api/export/*`, covering Workflow.md's Report Generation
section (5.5):

- `GET /api/export/reports.csv` — same filters as `/api/reports`
  (`status`, `priority`, `emergencyType`, `verificationStatus`)
- `GET /api/export/logs.csv?limit=1000` — raw message log export
- `GET /api/export/metrics.csv?limit=1000` — raw delivery metrics export
- `GET /api/export/incident-summary.pdf` — a full post-incident PDF report:
  summary totals, distribution breakdowns, response time statistics,
  packet delivery stats, per-node reliability, special-handling flag
  frequency, and a table of currently active critical reports — all built
  directly on the Module 5 analytics queries.

Implementation notes:

- CSV generation is a small dependency-free utility (`src/utils/csv.js`)
  rather than a library, since it's simple to get right and easy to test.
  It properly escapes commas/quotes/newlines, uses CRLF line endings for
  Excel compatibility on Windows, and always includes a header row (fixed
  column list, not inferred) even when there are zero matching rows — a
  0-byte CSV with no headers is a worse failure mode than an empty table.
- CSV responses are prefixed with a UTF-8 BOM so Excel renders non-ASCII
  text correctly (relevant given the PRD's multilingual expansion plans).
- PDF generation uses `pdfkit`, the standard lightweight **server-side**
  PDF library for Node — unlike the browser-side `jsPDF` the Electron
  version of this project would have used, `pdfkit` needs no headless
  browser and streams straight to the HTTP response.
- Every hardcoded CSV header list was diffed against the actual
  `schema.sql` column definitions (not just eyeballed) to make sure
  there's no column/header mismatch. The PDF generator was also exercised
  against realistic mock data shaped exactly like the real analytics
  functions return, to catch any runtime errors before shipping.

## Module 7 — Cloud Sync

What's included:

- **A cloud sync client** (`src/services/cloudSync.js`) that runs on an
  interval, batches up pending `sync_queue` rows (populated since
  Module 3), pushes them to a configurable cloud API, and only marks them
  synced after the cloud confirms receipt. If the push fails for any
  reason — no internet, cloud API down, bad response — every row in that
  batch stays `pending` and gets retried next cycle. No partial marking,
  no data loss, no crash: a cloud outage is treated as a routine, expected
  condition for an offline-first system, not an error state.
- Uses Node's native `fetch` (stable since Node 18) instead of adding
  `axios` as a dependency — one less thing to install.
- `GET /api/sync/status` — pending queue size, oldest pending timestamp,
  and the last sync attempt's outcome
- `POST /api/sync/trigger` — force an immediate push instead of waiting
  for the next interval (useful for demos/testing)
- **A reference cloud server** in `cloud-sync-reference/` — a small
  standalone Express app implementing `POST /sync/push` and
  `GET /sync/pull`, so the sync client above has something real to talk to
  without needing an actual cloud deployment. See its own README for setup
  and how to turn it into a real deployment later.

Both halves were tested against real, executing code rather than just
syntax-checked:

- The sync client was run against a real (test-only) HTTP server in this
  sandbox — both success and failure paths confirmed: on success, the
  right rows get marked synced and the exact JSON payload shape was
  captured and verified; on failure (server down, or a 500 response), zero
  rows get marked synced and the error is caught cleanly. A recovery
  scenario was also tested end-to-end: server down → tick fails → server
  comes up → next tick succeeds and status flips from `error` to
  `success`.
- The reference server's actual route handlers (push validation, storage,
  the `/synced` debug view, and API key auth — both rejection and
  acceptance) were exercised directly via a small mocked Express/SQLite
  harness, not just read over.

Not yet included:

- The client doesn't call `GET /sync/pull` yet — that's for pulling
  updates from other gateway stations in a multi-campus deployment, which
  is beyond this single-gateway prototype's current scope (see PRD 9.2).
  The endpoint exists on the reference server for when that's needed.
- A real deployed cloud backend — `cloud-sync-reference/` is a local test
  double, not something running on Render/Railway yet. That's a deliberate
  next step for you to take when you're ready to actually deploy it,
  documented in that folder's README.

This closes out every module from the original roadmap.

## Project Structure

```text
emergency-backend/
├── src/
│   ├── config/         # env-based configuration
│   ├── db/
│   │   ├── schema.sql        # table definitions
│   │   ├── index.js          # connection + migration runner
│   │   └── models/
│   │       ├── nodes.js
│   │       ├── emergencyReports.js
│   │       ├── messageLogs.js
│   │       ├── deliveryMetrics.js
│   │       ├── syncQueue.js
│   │       ├── analytics.js   # aggregation queries for dashboard panels
│   │       └── index.js       # barrel export
│   ├── ingestion/
│   │   ├── packetSchema.js    # validates + normalizes raw packets
│   │   ├── ingestPacket.js    # the shared pipeline (validate/store/log/metrics)
│   │   ├── simulator.js       # fake packet generator (default mode)
│   │   ├── serialListener.js  # real ESP32-over-USB listener
│   │   └── index.js           # picks simulator or serial based on config
│   ├── utils/
│   │   ├── eventBus.js        # decouples ingestion from the WebSocket layer
│   │   ├── parseId.js         # validates numeric route params
│   │   ├── time.js            # correct UTC parsing of SQLite timestamps
│   │   ├── csv.js             # dependency-free CSV serialization
│   │   └── formatDuration.js  # ms -> "Xm Ys" for the PDF report
│   ├── export/
│   │   └── incidentSummaryPdf.js  # renders the post-incident PDF via pdfkit
│   ├── routes/
│   │   ├── reports.js    # list/filter, journey view, status/verification/assign
│   │   ├── nodes.js      # list/filter, status + battery updates
│   │   ├── logs.js       # message journey + recent feed
│   │   ├── metrics.js    # per-message + recent delivery metrics
│   │   ├── ingest.js     # manual/test packet injection via the API
│   │   ├── analytics.js  # dashboard aggregation endpoints
│   │   ├── export.js     # CSV + PDF export endpoints
│   │   ├── sync.js       # cloud sync status + manual trigger
│   │   └── index.js      # mounts everything under /api
│   ├── websocket/
│   │   └── index.js     # WebSocket server, bridges eventBus -> clients
│   ├── services/
│   │   ├── nodeHealthMonitor.js  # flips stale nodes to OFFLINE in real time
│   │   └── cloudSync.js          # drains sync_queue to the cloud on an interval
│   ├── app.js           # Express app setup + /api mount + error handler
│   └── server.js        # entry point (http server + Express + WebSocket)
├── scripts/
│   ├── reset-db.js         # wipes the local SQLite file
│   └── ws-test-client.js   # CLI client to watch the WebSocket stream
├── data/                # SQLite file lives here (gitignored)
├── cloud-sync-reference/  # standalone reference cloud API (see its own README)
│   ├── server.js
│   ├── package.json
│   └── README.md
├── .env.example
└── package.json
```

## Setup

```bash
npm install
cp .env.example .env
npm run dev      # starts with nodemon, auto-restarts on changes
# or
npm start
```

Then check:

```bash
curl http://localhost:4000/health
# {"status":"ok","env":"development","dbConnected":true}
```

The SQLite file is created automatically at `data/emergency.db` on first run
(no manual migration step needed — `runMigrations()` runs the schema on
every startup using `CREATE TABLE IF NOT EXISTS`).

To wipe the local database during development:

```bash
npm run db:reset
```

## Trying Out Module 3

With the server running (`npm run dev`), the simulator is still generating
packets in the background, so there's data to query right away:

```bash
# List everything, critical-first
curl http://localhost:4000/api/reports

# Filter
curl "http://localhost:4000/api/reports?priority=CRITICAL&status=RECEIVED"

# One report's full journey (report + logs + delivery metrics)
curl http://localhost:4000/api/reports/1/journey

# Move it through the lifecycle
curl -X PATCH http://localhost:4000/api/reports/1/status \
  -H "Content-Type: application/json" -d '{"status":"ACKNOWLEDGED"}'

curl -X PATCH http://localhost:4000/api/reports/1/verification \
  -H "Content-Type: application/json" -d '{"verificationStatus":"VERIFIED"}'

curl -X PATCH http://localhost:4000/api/reports/1/assign \
  -H "Content-Type: application/json" -d '{"assignedTo":"Coordinator A"}'

# Node health
curl http://localhost:4000/api/nodes
curl -X PATCH http://localhost:4000/api/nodes/GATEWAY_C \
  -H "Content-Type: application/json" -d '{"batteryStatus": 87}'

# Manually log an emergency (e.g. phoned in, not from the mesh)
curl -X POST http://localhost:4000/api/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "messageId": "PHONE-0001",
    "sourceNode": "NODE_A1",
    "type": "MEDICAL",
    "priority": "CRITICAL",
    "peopleCount": 1,
    "location": "BUILDING_B",
    "hopCount": 0
  }'
```

To switch to real hardware later, set in `.env`:

```env
INGESTION_MODE=serial
SERIAL_PORT_PATH=/dev/ttyUSB0   # or COM3 on Windows
```

and install the serial dependency (kept optional so it doesn't block
install without hardware):

```bash
npm install serialport @serialport/parser-readline
```

## Trying Out Module 4

In one terminal, run the server as usual:

```bash
npm run dev
```

In a second terminal, run the included test client to watch the live stream:

```bash
npm run ws:test
```

You should see an `INIT` snapshot immediately, then a new `report:new`
message every time the simulator ticks:

```
--- [INIT] @ 2026-09-09T11:20:00.000Z ---
{ "reports": [...], "nodes": [...] }

--- [report:new] @ 2026-09-09T11:20:04.123Z ---
{ "report_id": 12, "message_id": "SIM-1042", "priority": "CRITICAL", ... }
```

While that's running, trigger other event types from a third terminal using
the REST API — you'll see the matching WebSocket message appear instantly:

```bash
# -> report:updated
curl -X PATCH http://localhost:4000/api/reports/1/status \
  -H "Content-Type: application/json" -d '{"status":"ACKNOWLEDGED"}'

# -> node:updated
curl -X PATCH http://localhost:4000/api/nodes/GATEWAY_C \
  -H "Content-Type: application/json" -d '{"batteryStatus": 42}'
```

To see the node health monitor in action, lower the threshold in `.env` so
you don't have to wait around:

```env
NODE_HEALTH_CHECK_INTERVAL_MS=3000
NODE_OFFLINE_THRESHOLD_MS=8000
```

Restart the server — since the simulator only picks one of three access
nodes per tick, you'll see some of them flip to `OFFLINE` (and broadcast a
`node:updated` event) whenever they haven't been picked in a while.

## Trying Out Module 5

With the simulator running for a bit (give it a minute or two so there's
enough data to look interesting):

```bash
curl http://localhost:4000/api/analytics/summary
curl http://localhost:4000/api/analytics/distribution
curl http://localhost:4000/api/analytics/response-times
curl http://localhost:4000/api/analytics/delivery
curl http://localhost:4000/api/analytics/hotspots
curl "http://localhost:4000/api/analytics/trend?bucket=hour&sinceHours=24"
curl http://localhost:4000/api/analytics/peak-hours
curl http://localhost:4000/api/analytics/nodes
curl http://localhost:4000/api/analytics/flags
```

`response-times` and `delivery` will look sparse until reports have
actually been acknowledged/resolved — try walking a few through the
lifecycle first (see the Module 3 section above) to get non-null numbers.

## Trying Out Module 6

New dependency this time — run `npm install` to pull in `pdfkit` before
starting the server.

```bash
# CSV exports — open these directly in Excel/Sheets
curl -o reports.csv http://localhost:4000/api/export/reports.csv
curl -o reports-critical.csv "http://localhost:4000/api/export/reports.csv?priority=CRITICAL"
curl -o logs.csv http://localhost:4000/api/export/logs.csv
curl -o metrics.csv http://localhost:4000/api/export/metrics.csv

# PDF incident summary
curl -o incident-summary.pdf http://localhost:4000/api/export/incident-summary.pdf
```

Open `incident-summary.pdf` — you should see summary totals, distribution
breakdowns, response time stats, delivery stats, a node reliability table,
flag counts, and a list of active critical reports, all as of the moment
you requested it.

> **Note:** `nodemon` is configured to only watch `src/` (see
> `nodemonConfig` in `package.json`), specifically so that downloading a
> CSV/PDF into the project folder doesn't trigger a restart mid-download
> and kill the connection. If you ever see a download get cut off with
> "connection forcibly closed", that's this exact issue — either confirm
> you're on the latest `package.json`, or just download exports to a
> different folder (e.g. your Downloads folder) to sidestep it entirely.

## Trying Out Module 7

You need two things running at once, in separate terminals:

```bash
# Terminal 1 — the reference cloud server
cd cloud-sync-reference
npm install
cp .env.example .env
npm run dev

# Terminal 2 — the main backend (as usual)
cd emergency-backend
npm run dev
```

The main backend's console should show:

```
[cloud-sync] Will sync to http://localhost:5000 every 30000ms
[cloud-sync] Pushed 3 record(s) to http://localhost:5000
```

Check what actually arrived on the "cloud" side:

```bash
curl http://localhost:5000/synced
```

Check sync status from the main backend's own perspective:

```bash
curl http://localhost:4000/api/sync/status
```

To see the offline-first behavior for real: stop the reference server
(Ctrl+C in Terminal 1), let the simulator generate a few more reports, and
watch the main backend's console calmly log
`[cloud-sync] Skipped this cycle (cloud unreachable): fetch failed` every
30 seconds instead of crashing. Restart the reference server, and the next
sync tick will push everything that piled up while it was down.

## Testing

The test suite lives in `tests/` and uses Node's built-in test runner
(`node:test` + `node:assert`) — zero new dependencies, consistent with the
rest of this project.

```bash
npm test                 # everything
npm run test:unit        # just the unit layer
npm run test:integration # just the integration layer
npm run test:system      # just the system layer
```

Tests are organized in three layers, built up one at a time:

- **`tests/unit/`** (done) — pure functions and mockable logic, no
  database or network involved. Covers packet validation, CSV
  serialization, the route-param validator, the SQLite timestamp fix, the
  PDF duration formatter, the full ingestion pipeline (`ingestPacket.js`,
  mocking the DB models and event bus), the cloud sync client (mocking
  `syncQueue` and intercepting `fetch`), and the node health monitor
  (mocking the nodes model). `tests/helpers/mockModule.js` is the shared
  trick behind all of this: it injects a fake module straight into Node's
  `require.cache`, so files like `ingestPacket.js` load with fake
  dependencies instead of needing a real SQLite database.
- **`tests/integration/`** (done) — the real `db/models/*.js` and
  `analytics.js` running against a real, temporary SQLite database
  (`tests/helpers/testDb.js` points `DB_PATH` at a fresh temp file and
  requires the actual production code path — no mocking at the DB layer
  at all). Needs `better-sqlite3` actually installed (`npm install`) to
  run — see the note below on how this was still verified in a sandbox
  without it.
- **`tests/system/`** (done) — the real, unmodified server spawned as a
  genuine OS child process (`node src/server.js`, exactly like `npm start`
  would), hit with real HTTP requests over a real ephemeral port, plus
  `cloud-sync-reference` spawned as a second real process for the cloud
  sync scenarios. `tests/helpers/testServer.js` / `testCloudServer.js` do
  the spawning and health-check polling.

56 unit tests and 32 integration tests currently pass. Unit test coverage:

| Test file | Covers |
|---|---|
| `packetSchema.test.js` | Every validation rule in `ingestion/packetSchema.js` |
| `csv.test.js` | `utils/csv.js` — escaping, CRLF, empty-array headers |
| `parseId.test.js` | `utils/parseId.js` |
| `time.test.js` | `utils/time.js` — the UTC-parsing fix, checked against `Date.UTC()` |
| `formatDuration.test.js` | `utils/formatDuration.js` |
| `ingestPacket.test.js` | `ingestion/ingestPacket.js` — valid/invalid/duplicate branches, node upserts, event emissions |
| `cloudSync.test.js` | `services/cloudSync.js` — success, no-op, unreachable cloud, error response, status tracking |
| `nodeHealthMonitor.test.js` | `services/nodeHealthMonitor.js` — stale/fresh/offline/null-timestamp node handling |

Integration test coverage:

| Test file | Covers |
|---|---|
| `db-models.test.js` | Every function in `db/models/*.js` against a real database: upserts, CHECK constraints (priority/type enums enforced even if application validation is bypassed), `UNIQUE` on `message_id`, CRITICAL-first sorting, filtering, pagination, status/verification lifecycle timestamps, `syncQueue`'s partial `markSynced`. |
| `analytics.test.js` | Every `analytics.js` query against a real, seeded database: summary counts, distributions, response-time stats (with a floating-point tolerance — see below), delivery success rate, hotspots, peak-hour zero-filling, and the `COUNT(DISTINCT report_id)` node-reliability fix. |

System test coverage:

| Test file | Covers |
|---|---|
| `fullLifecycle.test.js` | 13 checks against the real, running server over real HTTP: health check, ingest → appears via API, duplicate rejection, malformed-packet 400, the full status/verification/assignment lifecycle, the combined journey view, analytics reflecting the resolved report, CSV export containing it, PDF export producing real bytes, `sync_queue` reflecting it, clean JSON 404/400 handling, and node health showing the originating node online. |
| `cloudSync.test.js` | The same cloud sync flow as Module 7's manual walkthrough, but as an automated test across two real, independently-spawned processes: a push queues but doesn't send until triggered, a manual trigger actually delivers the record to the real reference server, the local queue reflects success, and an unreachable cloud is handled cleanly (502, nothing lost, and — see below — the status endpoint now correctly reflects the failure). |
| `websocket.test.js` | INIT snapshot on connect, `report:new`/`report:updated`/`packet:duplicate` broadcasts — written against the real `ws`-based server exactly as it runs in production. **This one needs the real `ws` package to actually execute** (see the note below on why it's the one piece not independently verified here). |

> **A real bug this layer caught, in the actual application (not a test
> artifact):** `POST /api/sync/trigger` calls `pushPendingBatch()`
> directly, but the status-tracking variables exposed via
> `GET /api/sync/status` were only ever updated by `syncTick()` — the
> wrapper used by the *background interval*, not by the manual trigger
> route. A manually triggered failure never showed up in the status
> endpoint; it just silently reflected whatever the last automatic tick
> happened to be (often a stale, unrelated "success" from server
> startup). This surfaced as a real test failure in `cloudSync.test.js`
> and was only reachable through a genuine multi-process, real-HTTP,
> real-timing system test — no unit or integration test exercises the
> interaction between the trigger route and the interval's status
> tracking. Fixed by moving status tracking into `pushPendingBatch()`
> itself, so both callers update the same shared state.
>
> **How the HTTP-based tests were verified without `express`, `ws`,
> `pdfkit`, `cors`, or `morgan` installed:** the same require-cache
> interception technique used throughout this project's testing, scaled
> up — a purpose-built, ~150-line Express-compatible router (not a
> general reimplementation, just exactly the routing features this app's
> `app.js`/`routes/*.js` actually use: exact paths, single `:param`
> segments, JSON body parsing, sub-router mounting, error middleware) let
> the real, unmodified `server.js` be spawned as a genuine child process
> and hit with real HTTP requests. Building this shim caught two bugs in
> itself before it could be trusted: a two-level sub-router mount
> (`app → /api → routes/index.js → /ingest → ingest.js`) lost the correct
> path because `rawPath` wasn't propagated when flattening — a one-level
> toy test hadn't caught it, since none of this app's own routes are
> nested that deeply on their own; and `cloud-sync-reference/server.js`
> calls `app.listen()` directly (rather than wrapping its own
> `http.createServer(app)`, the pattern `emergency-backend`'s own
> `server.js` uses), which the shim initially didn't support at all.
>
> **What genuinely could not be verified here:** `websocket.test.js`
> needs a real WebSocket client connecting to a real WebSocket server
> over the actual wire protocol (RFC 6455 framing and masking). Unlike
> `better-sqlite3` (where Node's built-in `node:sqlite` is a close enough
> stand-in) or `express` (small and bounded enough to shim credibly),
> there's no Node-native equivalent for `ws`, and reimplementing a binary
> network protocol from scratch just for sandbox verification carries
> more risk of the shim itself being wrong than value gained. This test
> is written correctly — it mirrors exactly how `src/websocket/index.js`
> and `scripts/ws-test-client.js` already use the real `ws` API — but it
> needs `npm run test:system` on a real machine to confirm.

> **A real, floating-point finding from actually running these against a
> real SQLite engine:** `getResponseTimeStats()`'s `julianday()`-based
> math has genuine sub-millisecond floating-point drift — an exact
> 5-minute gap measured back as `299999.982...ms`, not exactly `300000`.
> This isn't a bug; it's inherent to how SQLite represents Julian day
> numbers as floating-point doubles, and it would happen with the real
> `better-sqlite3` too, since it's the same underlying math. The
> integration tests compare these values with a small tolerance rather
> than exact equality, because asserting exact equality would make the
> test flaky for a reason that has nothing to do with correctness.
>
> **A real, schema-level finding:** the integration tests initially failed
> with `FOREIGN KEY constraint failed`, because `emergency_reports.source_node`
> and `message_logs.node_id` both reference `nodes.node_id`, and the tests
> were creating reports/logs without first seeding the referenced node. In
> production, `ingestPacket.js` always upserts the node first, so this
> never surfaces there — but it was a genuine gap in the *test setup*
> (now fixed by seeding the referenced node first, exactly like production
> does), and a nice confirmation that the foreign key constraint is
> actually being enforced.
>
> **How the integration layer was verified without `better-sqlite3`
> installed:** rather than just writing these tests and hoping, a
> sandbox-only shim (never shipped) intercepted `require('better-sqlite3')`
> and redirected it to Node's built-in, zero-install `node:sqlite` module,
> whose API turned out to be close enough (same named-parameter binding,
> same `{ lastInsertRowid, changes }` shape from `.run()`) to run the
> exact, unmodified shipped test files for real. All 32 integration tests
> were confirmed passing this way, repeatedly, before being sent to you.
> This also caught and fixed a real resource leak: if database setup ever
> throws partway through (as it did while iterating on the verification
> shim itself), the temp directory it had already created wasn't being
> cleaned up. `testDb.js` now wraps setup in a try/catch so that even a
> failed setup cleans up after itself.

> **Worth knowing:** the very first real-world run of this suite (on a
> non-UTC machine) caught a genuine bug in `parseSqliteTimestamp()` that
> had been invisible in this sandbox's UTC-only environment — a value
> containing `T` but no explicit `Z`/offset was being trusted as already
> UTC, when JS actually still parses that as local time. It's fixed now,
> and `time.test.js` includes a permanent regression test that spawns real
> child processes under several different timezones (not just whatever
> timezone happens to be running the tests) specifically so this class of
> bug can't silently reappear. The bug never affected the running app
> itself — the only real caller always passes SQLite's own
> space-separated format, never the `T`-but-no-zone shape — but it was a
> real gap in the utility's other branch, and the test suite is exactly
> what's supposed to catch that.
>
> One more thing worth recording: the regression test *itself* initially
> had a separate, Windows-only bug, unrelated to timezones at all. It
> embedded an absolute file path into a script string passed to `node -e`,
> and paths containing spaces (a very normal thing on Windows — e.g. a
> project folder under `OneDrive\Desktop\BE Project\`) don't reliably
> survive that kind of string embedding through Windows' process-argument
> quoting. The fix was to invoke a real standalone script file
> (`tests/helpers/printParsedTimestamps.js`) by path instead of smuggling
> a path inside an inline string — a plain file path passed as its own
> argument has no such problem on any platform.

## Data Model

| Table | Purpose |
|---|---|
| `nodes` | Every ESP32 node (access, relay, gateway) and its live status/battery |
| `emergency_reports` | Each SOS report, its priority, status lifecycle, and verification state |
| `message_logs` | Event trail per message (received, forwarded, duplicate ignored, etc.) |
| `delivery_metrics` | Per-message hop count, latency, duplicate count, packet size |
| `sync_queue` | Pending local writes waiting to be pushed to a cloud backend later |

## Where This Leaves Things

All 7 modules from the original roadmap are complete: scaffolding + DB,
packet ingestion, the REST API, WebSocket real-time updates, analytics,
PDF/CSV export, and cloud sync. This backend is functionally complete
against the PRD and Workflow.md, minus the Electron shell and React
dashboard (out of scope, per the original brief) and real ESP32 hardware
(simulated throughout, but swappable via `INGESTION_MODE=serial` with zero
code changes).

On top of that, a three-layer test suite (`tests/unit`, `tests/integration`,
`tests/system` — see the Testing section above) covers all seven modules,
including two real bugs it caught along the way: a timezone-parsing gap in
`utils/time.js`, and a status-tracking gap between the cloud sync trigger
route and its background interval. Run `npm test`.

Reasonable next steps from here, if wanted, rather than more numbered
modules:

- **Point a real frontend at this API** — everything under `/api/*` and
  `ws://.../ws` is ready to be consumed by a dashboard, whether that's the
  originally-planned React+Electron app or something else entirely.
- **Test against real hardware** once ESP32 nodes are available — switch
  `INGESTION_MODE=serial`, install `serialport`, and everything downstream
  (storage, API, WebSocket, analytics, export, sync) needs no changes.
- **Deploy `cloud-sync-reference/` for real** — swap SQLite for Postgres
  and deploy it, per that folder's README, once actual multi-device or
  multi-station sync is needed.
- **Harden for production** — things like authentication on the REST API
  itself (currently open), input sanitization review, and structured
  logging would be the natural next layer if this moves past prototype
  stage.
