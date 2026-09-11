const { db } = require('../index');

/** Active/critical/resolved totals and node online counts for summary cards. */
function getSummary() {
  const totals = db
    .prepare(
      `
    SELECT
      COUNT(*) AS totalReports,
      SUM(CASE WHEN status != 'RESOLVED' THEN 1 ELSE 0 END) AS totalActive,
      SUM(CASE WHEN status != 'RESOLVED' AND priority = 'CRITICAL' THEN 1 ELSE 0 END) AS totalCriticalActive,
      SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END) AS totalResolved,
      COALESCE(SUM(CASE WHEN status != 'RESOLVED' THEN people_count ELSE 0 END), 0) AS peopleAffectedActive
    FROM emergency_reports
  `
    )
    .get();

  const nodeTotals = db
    .prepare(
      `SELECT COUNT(*) AS totalNodes, SUM(CASE WHEN status = 'ONLINE' THEN 1 ELSE 0 END) AS onlineNodes FROM nodes`
    )
    .get();

  return { ...totals, ...nodeTotals };
}

/** Breakdown by type/priority/status/verification status, for pie/bar charts. */
function getDistribution() {
  return {
    byType: db
      .prepare(
        `SELECT emergency_type AS type, COUNT(*) AS count
         FROM emergency_reports GROUP BY emergency_type ORDER BY count DESC`
      )
      .all(),
    byPriority: db
      .prepare(
        `SELECT priority, COUNT(*) AS count
         FROM emergency_reports GROUP BY priority ORDER BY count DESC`
      )
      .all(),
    byStatus: db
      .prepare(
        `SELECT status, COUNT(*) AS count
         FROM emergency_reports GROUP BY status ORDER BY count DESC`
      )
      .all(),
    byVerificationStatus: db
      .prepare(
        `SELECT verification_status AS verificationStatus, COUNT(*) AS count
         FROM emergency_reports GROUP BY verification_status ORDER BY count DESC`
      )
      .all(),
  };
}

/**
 * Response time stats for each lifecycle stage. Uses SQLite's own
 * julianday() math rather than parsing timestamps in JS — since both sides
 * of each subtraction are SQLite-native "YYYY-MM-DD HH:MM:SS" UTC values,
 * this avoids the local-timezone misparse that JS's Date would introduce
 * (see src/utils/time.js for where that matters elsewhere in the app).
 */
function getResponseTimeStats() {
  const stage = (fromCol, toCol) =>
    db
      .prepare(
        `
      SELECT
        COUNT(*) AS sampleSize,
        AVG((julianday(${toCol}) - julianday(${fromCol})) * 86400000) AS avgMs,
        MIN((julianday(${toCol}) - julianday(${fromCol})) * 86400000) AS minMs,
        MAX((julianday(${toCol}) - julianday(${fromCol})) * 86400000) AS maxMs
      FROM emergency_reports
      WHERE ${fromCol} IS NOT NULL AND ${toCol} IS NOT NULL
    `
      )
      .get();

  return {
    receivedToAcknowledged: stage('received_at', 'acknowledged_at'),
    acknowledgedToResolved: stage('acknowledged_at', 'resolved_at'),
    receivedToResolved: stage('received_at', 'resolved_at'),
  };
}

/** Packet delivery success rate, latency, hop count, and duplicate totals. */
function getDeliveryStats() {
  const row = db
    .prepare(
      `
    SELECT
      COUNT(*) AS totalMetrics,
      SUM(CASE WHEN delivery_status = 'DELIVERED' THEN 1 ELSE 0 END) AS delivered,
      SUM(CASE WHEN delivery_status = 'FAILED' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN delivery_status = 'PENDING' THEN 1 ELSE 0 END) AS pending,
      AVG(latency_ms) AS avgLatencyMs,
      AVG(hop_count) AS avgHopCount,
      COALESCE(SUM(duplicate_count), 0) AS totalDuplicates,
      AVG(packet_size_raw) AS avgPacketSizeRaw,
      AVG(packet_size_compressed) AS avgPacketSizeCompressed
    FROM delivery_metrics
  `
    )
    .get();

  const deliverySuccessRate = row.totalMetrics > 0 ? (row.delivered / row.totalMetrics) * 100 : null;

  return { ...row, deliverySuccessRate };
}

/** Which locations generate the most reports (and how many are critical). */
function getHotspots(limit = 10) {
  return db
    .prepare(
      `
    SELECT
      location,
      COUNT(*) AS count,
      SUM(CASE WHEN priority = 'CRITICAL' THEN 1 ELSE 0 END) AS criticalCount
    FROM emergency_reports
    GROUP BY location
    ORDER BY count DESC
    LIMIT ?
  `
    )
    .all(limit);
}

/**
 * Report volume over time, bucketed by hour or day.
 * `sinceHours`, if given, limits to the last N hours (e.g. 24, 168).
 */
function getTrend(bucket = 'hour', sinceHours = null) {
  const format = bucket === 'day' ? '%Y-%m-%d' : '%Y-%m-%dT%H:00:00Z';
  let query = `SELECT strftime('${format}', received_at) AS bucket, COUNT(*) AS count FROM emergency_reports`;
  const params = {};

  if (sinceHours) {
    query += ` WHERE received_at >= datetime('now', @sinceModifier)`;
    params.sinceModifier = `-${sinceHours} hours`;
  }

  query += ' GROUP BY bucket ORDER BY bucket ASC';
  return db.prepare(query).all(params);
}

/** Report volume by hour-of-day (0–23) across all history, zero-filled. */
function getPeakHours() {
  const rows = db
    .prepare(
      `SELECT CAST(strftime('%H', received_at) AS INTEGER) AS hour, COUNT(*) AS count
       FROM emergency_reports GROUP BY hour`
    )
    .all();

  const byHour = new Map(rows.map((r) => [r.hour, r.count]));
  return Array.from({ length: 24 }, (_, hour) => ({ hour, count: byHour.get(hour) || 0 }));
}

/**
 * Per-node reliability: how many reports each node has originated and how
 * many duplicate deliveries were observed for its messages. Uses
 * COUNT(DISTINCT report_id) because a message can have more than one
 * delivery_metrics row (the original delivery plus any duplicate attempts),
 * which would otherwise inflate the report count through the JOIN.
 */
function getNodeReliability() {
  return db
    .prepare(
      `
    SELECT
      n.node_id AS nodeId,
      n.node_type AS nodeType,
      n.status,
      n.battery_status AS batteryStatus,
      n.last_seen AS lastSeen,
      COUNT(DISTINCT er.report_id) AS reportsOriginated,
      COALESCE(SUM(dm.duplicate_count), 0) AS duplicatesObserved
    FROM nodes n
    LEFT JOIN emergency_reports er ON er.source_node = n.node_id
    LEFT JOIN delivery_metrics dm ON dm.message_id = er.message_id
    GROUP BY n.node_id
    ORDER BY n.node_id
  `
    )
    .all();
}

/** Frequency of the elderly/disability and immediate-rescue flags (PRD 6.7). */
function getFlagStats() {
  return db
    .prepare(
      `
    SELECT
      SUM(CASE WHEN elderly_or_disability = 1 THEN 1 ELSE 0 END) AS elderlyOrDisabilityTotal,
      SUM(CASE WHEN elderly_or_disability = 1 AND status != 'RESOLVED' THEN 1 ELSE 0 END) AS elderlyOrDisabilityActive,
      SUM(CASE WHEN immediate_rescue = 1 THEN 1 ELSE 0 END) AS immediateRescueTotal,
      SUM(CASE WHEN immediate_rescue = 1 AND status != 'RESOLVED' THEN 1 ELSE 0 END) AS immediateRescueActive
    FROM emergency_reports
  `
    )
    .get();
}

module.exports = {
  getSummary,
  getDistribution,
  getResponseTimeStats,
  getDeliveryStats,
  getHotspots,
  getTrend,
  getPeakHours,
  getNodeReliability,
  getFlagStats,
};
