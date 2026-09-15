const { db } = require('../index');

/** Called after every local write so the (future) cloud sync module can pick it up. */
function enqueue({ tableName, recordId, operation, payload }) {
  return db
    .prepare(
      'INSERT INTO sync_queue (table_name, record_id, operation, payload_json) VALUES (?, ?, ?, ?)'
    )
    .run(tableName, String(recordId), operation, JSON.stringify(payload ?? {}));
}

function getPending() {
  return db.prepare("SELECT * FROM sync_queue WHERE sync_status = 'pending' ORDER BY created_at ASC").all();
}

function markSynced(ids) {
  if (!ids || ids.length === 0) return;
  const placeholders = ids.map(() => '?').join(',');
  db.prepare(
    `UPDATE sync_queue SET sync_status = 'synced', synced_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`
  ).run(...ids);
}

module.exports = { enqueue, getPending, markSynced };
