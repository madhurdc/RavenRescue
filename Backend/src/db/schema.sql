-- ============================================================
-- Emergency Reporting System - Core Schema
-- Tables: nodes, emergency_reports, message_logs,
--         delivery_metrics, sync_queue
-- ============================================================

CREATE TABLE IF NOT EXISTS nodes (
  node_id         TEXT PRIMARY KEY,
  node_type       TEXT NOT NULL CHECK (node_type IN ('ACCESS', 'RELAY', 'GATEWAY')),
  status          TEXT NOT NULL DEFAULT 'OFFLINE' CHECK (status IN ('ONLINE', 'OFFLINE')),
  battery_status  INTEGER,
  last_seen       DATETIME,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS emergency_reports (
  report_id             INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id            TEXT UNIQUE NOT NULL,
  emergency_type        TEXT NOT NULL CHECK (
    emergency_type IN ('MEDICAL', 'FIRE', 'TRAPPED', 'FOOD', 'WATER', 'SHELTER', 'OTHER')
  ),
  priority              TEXT NOT NULL CHECK (priority IN ('LOW', 'MEDIUM', 'CRITICAL')),
  people_count          INTEGER,
  location              TEXT,
  source_node           TEXT REFERENCES nodes (node_id),
  hop_count             INTEGER DEFAULT 0,
  elderly_or_disability INTEGER DEFAULT 0,
  immediate_rescue      INTEGER DEFAULT 0,
  status                TEXT NOT NULL DEFAULT 'RECEIVED' CHECK (
    status IN ('REPORTED', 'RECEIVED', 'ACKNOWLEDGED', 'RESOLVED')
  ),
  verification_status   TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK (
    verification_status IN ('UNVERIFIED', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED')
  ),
  assigned_to           TEXT,
  duplicate_count       INTEGER DEFAULT 0,
  expiry_time           DATETIME,
  received_at           DATETIME DEFAULT CURRENT_TIMESTAMP,
  acknowledged_at       DATETIME,
  resolved_at           DATETIME
);

CREATE TABLE IF NOT EXISTS message_logs (
  log_id      INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id  TEXT NOT NULL,
  node_id     TEXT REFERENCES nodes (node_id),
  event_type  TEXT NOT NULL CHECK (
    event_type IN ('RECEIVED', 'FORWARDED', 'DUPLICATE_IGNORED', 'DUPLICATE_MERGED', 'EXPIRED', 'RELAY_QUEUED')
  ),
  timestamp   DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS delivery_metrics (
  metric_id               INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id              TEXT NOT NULL,
  hop_count               INTEGER,
  latency_ms              INTEGER,
  duplicate_count         INTEGER DEFAULT 0,
  delivery_status         TEXT CHECK (delivery_status IN ('DELIVERED', 'FAILED', 'PENDING')),
  packet_size_raw         INTEGER,
  packet_size_compressed  INTEGER,
  recorded_at             DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sync_queue (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name    TEXT NOT NULL,
  record_id     TEXT NOT NULL,
  operation     TEXT NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
  payload_json  TEXT,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  synced_at     DATETIME,
  sync_status   TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced'))
);

-- ============================================================
-- Indexes for common lookups and sort orders
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_reports_status ON emergency_reports (status);
CREATE INDEX IF NOT EXISTS idx_reports_priority ON emergency_reports (priority);
CREATE INDEX IF NOT EXISTS idx_reports_received_at ON emergency_reports (received_at);
CREATE INDEX IF NOT EXISTS idx_reports_content_dup ON emergency_reports (location, emergency_type, received_at);
CREATE INDEX IF NOT EXISTS idx_logs_message_id ON message_logs (message_id);
CREATE INDEX IF NOT EXISTS idx_metrics_message_id ON delivery_metrics (message_id);
CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON sync_queue (sync_status);
