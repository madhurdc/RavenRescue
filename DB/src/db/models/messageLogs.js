const { db } = require('../index');

function addLog({ messageId, nodeId = null, eventType }) {
  return db
    .prepare('INSERT INTO message_logs (message_id, node_id, event_type) VALUES (?, ?, ?)')
    .run(messageId, nodeId, eventType);
}

/** Full journey for one message: RECEIVED / FORWARDED / DUPLICATE_IGNORED / etc, in order. */
function getLogsForMessage(messageId) {
  return db
    .prepare('SELECT * FROM message_logs WHERE message_id = ? ORDER BY timestamp ASC')
    .all(messageId);
}

function getRecentLogs(limit = 100) {
  return db.prepare('SELECT * FROM message_logs ORDER BY timestamp DESC LIMIT ?').all(limit);
}

module.exports = { addLog, getLogsForMessage, getRecentLogs };
