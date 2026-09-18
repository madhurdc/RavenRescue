const { syncQueue } = require('../db/models');
const config = require('../config');

// In-memory status, exposed via GET /api/sync/status for visibility into
// whether syncing is actually working without digging through logs.
let lastAttemptAt = null;
let lastResult = null; // 'success' | 'error' | null (never attempted)
let lastError = null;
let lastPushedCount = 0;

/**
 * Pushes up to one batch of pending sync_queue rows to the cloud API.
 * Only marks rows as synced after the cloud confirms receipt — if the
 * request fails for any reason, every row in the batch stays 'pending'
 * and gets retried on the next tick. No partial marking.
 *
 * Also updates the shared status-tracking state directly, so a manually
 * triggered push (POST /api/sync/trigger calls this function directly,
 * not just the interval's syncTick()) is correctly reflected in
 * GET /api/sync/status too — not just automatic ticks.
 */
async function pushPendingBatch() {
  lastAttemptAt = new Date().toISOString();
  try {
    const pending = syncQueue.getPending().slice(0, config.cloudSync.batchSize);
    if (pending.length === 0) {
      lastResult = 'success';
      lastError = null;
      lastPushedCount = 0;
      return { pushed: 0 };
    }

    const records = pending.map((row) => ({
      id: row.id,
      tableName: row.table_name,
      recordId: row.record_id,
      operation: row.operation,
      payload: row.payload_json ? JSON.parse(row.payload_json) : null,
      createdAt: row.created_at,
    }));

    const headers = { 'Content-Type': 'application/json' };
    if (config.cloudSync.apiKey) headers['X-API-Key'] = config.cloudSync.apiKey;

    const response = await fetch(`${config.cloudSync.apiUrl}/sync/push`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ records }),
    });

    if (!response.ok) {
      throw new Error(`Cloud responded with HTTP ${response.status}`);
    }

    const ids = pending.map((row) => row.id);
    syncQueue.markSynced(ids);

    lastResult = 'success';
    lastError = null;
    lastPushedCount = ids.length;
    return { pushed: ids.length };
  } catch (err) {
    lastResult = 'error';
    lastError = err.message;
    lastPushedCount = 0;
    throw err; // still propagate - callers (syncTick, the /trigger route) react to this
  }
}

async function syncTick() {
  try {
    const result = await pushPendingBatch();
    if (result.pushed > 0) {
      console.log(`[cloud-sync] Pushed ${result.pushed} record(s) to ${config.cloudSync.apiUrl}`);
    }
  } catch (err) {
    // A cloud outage is an expected, routine condition for an offline-first
    // system — log it plainly and move on rather than treating it as a crash.
    console.log(`[cloud-sync] Skipped this cycle (cloud unreachable): ${err.message}`);
  }
}

function startCloudSync() {
  if (!config.cloudSync.enabled) {
    console.log('[cloud-sync] Disabled (CLOUD_SYNC_ENABLED=false)');
    return null;
  }
  console.log(
    `[cloud-sync] Will sync to ${config.cloudSync.apiUrl} every ${config.cloudSync.intervalMs}ms`
  );
  syncTick(); // attempt once immediately instead of waiting a full interval
  return setInterval(syncTick, config.cloudSync.intervalMs);
}

function getSyncStatus() {
  return { lastAttemptAt, lastResult, lastError, lastPushedCount };
}

module.exports = { startCloudSync, pushPendingBatch, getSyncStatus };
