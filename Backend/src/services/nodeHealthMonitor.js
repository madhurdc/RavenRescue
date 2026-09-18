const { nodes } = require('../db/models');
const eventBus = require('../utils/eventBus');
const { parseSqliteTimestamp } = require('../utils/time');
const config = require('../config');

/**
 * A node is only ever marked ONLINE by the ingestion pipeline when a packet
 * arrives from it. Nothing ever notices when a node goes quiet — so this
 * runs periodically and flips any stale ONLINE node to OFFLINE, feeding the
 * Node Health Monitor panel (Workflow.md 5.2) in real time.
 */
function checkNodeHealth() {
  const allNodes = nodes.getAllNodes();
  const now = Date.now();

  for (const node of allNodes) {
    if (node.status !== 'ONLINE') continue;

    const lastSeenMs = parseSqliteTimestamp(node.last_seen);
    if (lastSeenMs === null) continue;

    if (now - lastSeenMs > config.nodeHealth.offlineThresholdMs) {
      nodes.updateNodeStatus(node.node_id, 'OFFLINE');
      const updated = nodes.getNodeById(node.node_id);
      eventBus.emit('node:updated', updated);
      console.log(
        `[node-health] ${node.node_id} marked OFFLINE (silent for over ${config.nodeHealth.offlineThresholdMs}ms)`
      );
    }
  }
}

function startNodeHealthMonitor() {
  console.log(
    `[node-health] Checking node liveness every ${config.nodeHealth.checkIntervalMs}ms ` +
      `(offline threshold: ${config.nodeHealth.offlineThresholdMs}ms)`
  );
  return setInterval(checkNodeHealth, config.nodeHealth.checkIntervalMs);
}

module.exports = { startNodeHealthMonitor, checkNodeHealth };
