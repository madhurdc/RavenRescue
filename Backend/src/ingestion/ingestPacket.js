const { emergencyReports, messageLogs, deliveryMetrics, nodes, syncQueue } = require('../db/models');
const { validatePacket } = require('./packetSchema');
const eventBus = require('../utils/eventBus');
const config = require('../config');

function parseTimestamp(ts) {
  if (ts == null) return null;
  if (typeof ts === 'number') return ts;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Single entry point for every packet the backend ever receives, whether it
 * came from the simulator or a real ESP32 gateway over USB serial.
 *
 * Pipeline (PRD Section 11 — Message Forwarding Logic):
 *   1. Validate the packet's fields.
 *   2. If the messageId has already been stored -> duplicate, ignore.
 *   3. Otherwise -> store the report, log the event, record delivery metrics,
 *      queue it for cloud sync, and notify the rest of the app.
 */
function ingestPacket(rawPacket) {
  const packetSizeRaw = Buffer.byteLength(JSON.stringify(rawPacket ?? {}));
  const { valid, errors, data } = validatePacket(rawPacket);

  if (!valid) {
    eventBus.emit('packet:invalid', { rawPacket, errors });
    return { status: 'INVALID', errors };
  }

  // The gateway node is the one physically wired to this backend (USB serial).
  const gatewayNode = nodes.upsertNode({ nodeId: config.ingestion.gatewayNodeId, nodeType: 'GATEWAY', status: 'ONLINE' });
  // The source node is the citizen access node that originated this report.
  const sourceNode = nodes.upsertNode({ nodeId: data.sourceNode, nodeType: 'ACCESS', status: 'ONLINE' });

  eventBus.emit('node:updated', gatewayNode);
  eventBus.emit('node:updated', sourceNode);

  const existing = emergencyReports.getReportByMessageId(data.messageId);
  if (existing) {
    messageLogs.addLog({
      messageId: data.messageId,
      nodeId: config.ingestion.gatewayNodeId,
      eventType: 'DUPLICATE_IGNORED',
    });
    deliveryMetrics.recordMetric({
      messageId: data.messageId,
      hopCount: data.hopCount,
      duplicateCount: 1,
      deliveryStatus: 'DELIVERED',
      packetSizeRaw,
    });
    eventBus.emit('packet:duplicate', { messageId: data.messageId, report: existing });
    return { status: 'DUPLICATE', report: existing };
  }

  const expiryTime = data.expiryTime || new Date(Date.now() + config.ingestion.expiryTtlMs).toISOString();

  const report = emergencyReports.createReport({
    messageId: data.messageId,
    emergencyType: data.emergencyType,
    priority: data.priority,
    peopleCount: data.peopleCount,
    location: data.location,
    sourceNode: data.sourceNode,
    hopCount: data.hopCount,
    elderlyOrDisability: data.elderlyOrDisability,
    immediateRescue: data.immediateRescue,
    status: 'RECEIVED',
    expiryTime,
  });

  messageLogs.addLog({
    messageId: data.messageId,
    nodeId: config.ingestion.gatewayNodeId,
    eventType: 'RECEIVED',
  });

  const sentAt = parseTimestamp(data.timestamp);
  const latencyMs = sentAt != null ? Math.max(0, Date.now() - sentAt) : null;

  deliveryMetrics.recordMetric({
    messageId: data.messageId,
    hopCount: data.hopCount,
    latencyMs,
    duplicateCount: 0,
    deliveryStatus: 'DELIVERED',
    packetSizeRaw,
  });

  syncQueue.enqueue({
    tableName: 'emergency_reports',
    recordId: report.report_id,
    operation: 'INSERT',
    payload: report,
  });

  eventBus.emit('report:new', report);

  return { status: 'CREATED', report };
}

module.exports = { ingestPacket };
