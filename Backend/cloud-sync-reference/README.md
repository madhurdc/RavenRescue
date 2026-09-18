# Cloud Sync Reference Server

A minimal, standalone Express app implementing the cloud side of
`emergency-backend`'s Module 7 sync design (see the main project's README
and Workflow.md Section 3.2).

**This is not a production cloud backend.** It exists so you can:

1. Actually run and test `emergency-backend`'s cloud sync client against
   something real, entirely on your own machine, with no internet
   required.
2. Have a working starting point to adapt into a real deployment (e.g. on
   Render or Railway, with a proper Postgres database instead of the local
   SQLite file this uses) later, per the PRD's recommended stack.

It stores every pushed record in one `synced_records` table — it doesn't
attempt to reconstruct full mirrored copies of `nodes`, `emergency_reports`,
etc. That's a deliberate scope cut for a reference/test double; a real
cloud backend would likely have one proper table per entity instead.

## Setup

```bash
cd cloud-sync-reference
npm install
cp .env.example .env
npm run dev
```

You should see:

```
Reference cloud API listening on port 5000
Auth: disabled (no CLOUD_API_KEY set)
```

By default this runs on port **5000** — `emergency-backend`'s
`CLOUD_SYNC_API_URL` already defaults to `http://localhost:5000`, so with
both projects running (in separate terminals, from separate folders), sync
should just start working with no extra configuration.

## Endpoints

- `GET /health` — confirms the server is up and whether auth is required
- `POST /sync/push` — `{ records: [...] }`, the exact batch shape
  `emergency-backend`'s cloud sync client sends
- `GET /sync/pull?since=<ISO timestamp>` — returns records received after
  that time (or everything, if omitted). Not yet called by
  `emergency-backend`'s client — provided for API completeness and future
  multi-gateway-station scenarios.
- `GET /synced` — debug view: the 200 most recently received records, so
  you can actually see what arrived

## Testing the full loop

With both servers running:

```bash
# Watch what arrives here as emergency-backend syncs in the background
curl http://localhost:5000/synced

# Or force an immediate push from emergency-backend instead of waiting
# for its 30-second interval:
curl -X POST http://localhost:4000/api/sync/trigger
```

## Requiring an API key

By default, auth is disabled (anyone who can reach the port can push). To
require a shared secret:

```env
# cloud-sync-reference/.env
CLOUD_API_KEY=some-shared-secret
```

```env
# emergency-backend/.env
CLOUD_SYNC_API_KEY=some-shared-secret
```

Restart both servers — pushes without a matching `X-API-Key` header will
now get `401 Unauthorized`.

## Deploying for real

To turn this into an actual cloud backend instead of a local test double:

1. Swap `better-sqlite3` for a Postgres client (e.g. `pg`) pointed at a
   Supabase or Neon database, per the PRD's recommended stack.
2. Replace the single `synced_records` log table with proper tables
   mirroring `emergency-backend`'s schema, and make `POST /sync/push`
   upsert into the right one based on each record's `tableName`.
3. Deploy to Render or Railway, set `CLOUD_API_KEY` there, and point
   `emergency-backend`'s `CLOUD_SYNC_API_URL` at the deployed URL.
