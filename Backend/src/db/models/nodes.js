const { db } = require('../index');

/**
 * Insert a node, or update it if it already exists (keyed on node_id).
 * Used both for manual registration and whenever a packet arrives
 * from a node we haven't seen recently.
 */
function upsertNode({ nodeId, nodeType, status = 'OFFLINE', batteryStatus = null }) {
  const stmt = db.prepare(`
    INSERT INTO nodes (node_id, node_type, status, battery_status, last_seen)
    VALUES (@nodeId, @nodeType, @status, @batteryStatus, CURRENT_TIMESTAMP)
    ON CONFLICT(node_id) DO UPDATE SET
      node_type       = excluded.node_type,
      status          = excluded.status,
      battery_status  = excluded.battery_status,
      last_seen       = CURRENT_TIMESTAMP
  `);
  stmt.run({ nodeId, nodeType, status, batteryStatus });
  return getNodeById(nodeId);
}

function getAllNodes() {
  return db.prepare('SELECT * FROM nodes ORDER BY node_id').all();
}

function getNodeById(nodeId) {
  return db.prepare('SELECT * FROM nodes WHERE node_id = ?').get(nodeId);
}

function updateNodeStatus(nodeId, status) {
  return db
    .prepare('UPDATE nodes SET status = ?, last_seen = CURRENT_TIMESTAMP WHERE node_id = ?')
    .run(status, nodeId);
}

function updateBatteryStatus(nodeId, batteryStatus) {
  return db
    .prepare('UPDATE nodes SET battery_status = ?, last_seen = CURRENT_TIMESTAMP WHERE node_id = ?')
    .run(batteryStatus, nodeId);
}

function touchLastSeen(nodeId) {
  return db.prepare('UPDATE nodes SET last_seen = CURRENT_TIMESTAMP WHERE node_id = ?').run(nodeId);
}

module.exports = {
  upsertNode,
  getAllNodes,
  getNodeById,
  updateNodeStatus,
  updateBatteryStatus,
  touchLastSeen,
};
