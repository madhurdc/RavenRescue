/**
 * Minimal reference implementation of the cloud side of Module 7's sync
 * design (Workflow.md Section 3.2). This is NOT a production cloud
 * backend — it's a small standalone Express app you can run locally to
 * actually test emergency-backend's cloud sync client against, and a
 * starting point for a real deployment (e.g. Render/Railway + Postgres)
 * later.
 *
 * What it stores: every pushed record gets logged into a local
 * `synced_records` table (SQLite here; would be a proper Postgres table,
 * or one table per mirrored entity, in a real deployment). It doesn't try
 * to reconstruct a full mirror of emergency-backend's schema — that's a
 * deliberate scope cut for a reference/test double.
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const PORT = Number(process.env.PORT) || 5000;
const API_KEY = process.env.CLOUD_API_KEY || '';

// --- Storage ---
const dbPath = process.env.CLOUD_DB_PATH || path.join(__dirname, 'data', 'cloud.db');
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS synced_records (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    source_table      TEXT NOT NULL,
    source_record_id  TEXT NOT NULL,
    operation         TEXT NOT NULL,
    payload_json      TEXT,
    received_at       DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// --- App ---
const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

/** No-op if CLOUD_API_KEY is unset (auth disabled for easy local testing). */
function checkApiKey(req, res, next) {
  if (!API_KEY) return next();
  if (req.get('X-API-Key') !== API_KEY) {
    return res.status(401).json({ error: 'Invalid or missing X-API-Key header' });
  }
  next();
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok', authRequired: Boolean(API_KEY) });
});

/**
 * POST /sync/push
 * Body: { records: [{ id, tableName, recordId, operation, payload, createdAt }, ...] }
 * This is exactly the batch shape emergency-backend's cloud sync client sends.
 */
app.post('/sync/push', checkApiKey, (req, res) => {
  const { records } = req.body ?? {};
  if (!Array.isArray(records)) {
    return res.status(400).json({ error: 'records must be an array' });
  }

  const insert = db.prepare(`
    INSERT INTO synced_records (source_table, source_record_id, operation, payload_json)
    VALUES (?, ?, ?, ?)
  `);

  const insertMany = db.transaction((rows) => {
    for (const r of rows) {
      insert.run(
        r.tableName || 'unknown',
        String(r.recordId ?? ''),
        r.operation || 'UNKNOWN',
        JSON.stringify(r.payload ?? null)
      );
    }
  });
  insertMany(records);

  console.log(`[cloud-api] Received ${records.length} record(s)`);
  res.json({ received: records.length });
});

/**
 * GET /sync/pull?since=<ISO timestamp>
 * Returns everything received after `since` (or everything, if omitted).
 * Not yet consumed by emergency-backend's client — provided for API
 * completeness and for testing multi-station pull scenarios later.
 */
app.get('/sync/pull', checkApiKey, (req, res) => {
  const { since } = req.query;
  const rows = since
    ? db.prepare('SELECT * FROM synced_records WHERE received_at > ? ORDER BY received_at ASC').all(since)
    : db.prepare('SELECT * FROM synced_records ORDER BY received_at ASC').all();
  res.json({ records: rows });
});

/** GET /synced — debug view of everything this reference server has received. */
app.get('/synced', checkApiKey, (req, res) => {
  const rows = db.prepare('SELECT * FROM synced_records ORDER BY received_at DESC LIMIT 200').all();
  res.json({ count: rows.length, records: rows });
});

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.listen(PORT, () => {
  console.log(`Reference cloud API listening on port ${PORT}`);
  console.log(`Auth: ${API_KEY ? 'enabled (X-API-Key required)' : 'disabled (no CLOUD_API_KEY set)'}`);
});
