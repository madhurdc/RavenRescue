const { db } = require('../index');

function recordMetric(data) {
  return db
    .prepare(
      `
    INSERT INTO delivery_metrics (
      message_id, hop_count, latency_ms, duplicate_count,
      delivery_status, packet_size_raw, packet_size_compressed
    ) VALUES (
      @messageId, @hopCount, @latencyMs, @duplicateCount,
      @deliveryStatus, @packetSizeRaw, @packetSizeCompressed
    )
  `
    )
    .run({
      messageId: data.messageId,
      hopCount: data.hopCount ?? null,
      latencyMs: data.latencyMs ?? null,
      duplicateCount: data.duplicateCount ?? 0,
      deliveryStatus: data.deliveryStatus || 'DELIVERED',
      packetSizeRaw: data.packetSizeRaw ?? null,
      packetSizeCompressed: data.packetSizeCompressed ?? null,
    });
}

function getMetricsForMessage(messageId) {
  return db.prepare('SELECT * FROM delivery_metrics WHERE message_id = ?').all(messageId);
}

function getAllMetrics(limit = 200) {
  return db.prepare('SELECT * FROM delivery_metrics ORDER BY recorded_at DESC LIMIT ?').all(limit);
}

module.exports = { recordMetric, getMetricsForMessage, getAllMetrics };
