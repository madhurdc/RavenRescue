const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createTestDb } = require('../helpers/testDb');

let testDb;

beforeEach(() => {
  testDb = createTestDb();
});

afterEach(() => {
  testDb.cleanup();
});

/**
 * Directly inserts a report with explicit timestamps, bypassing
 * createReport()'s CURRENT_TIMESTAMP defaults, so response-time math can
 * be tested against known, controlled values rather than "now".
 *
 * Also upserts the referenced node first - source_node is a foreign key
 * to nodes.node_id, and in production ingestPacket.js always satisfies
 * that before ever creating a report, so tests need to as well.
 */
function insertReportWithTimestamps(testDb, {
  messageId,
  priority = 'LOW',
  emergencyType = 'MEDICAL',
  location = 'BUILDING_A',
  sourceNode = 'NODE_A1',
  receivedAt,
  acknowledgedAt = null,
  resolvedAt = null,
  status = 'RECEIVED',
  elderlyOrDisability = 0,
  immediateRescue = 0,
}) {
  const { db, models } = testDb;
  models.nodes.upsertNode({ nodeId: sourceNode, nodeType: 'ACCESS', status: 'ONLINE' });

  db.prepare(`
    INSERT INTO emergency_reports (
      message_id, emergency_type, priority, people_count, location, source_node,
      hop_count, elderly_or_disability, immediate_rescue, status, verification_status,
      received_at, acknowledged_at, resolved_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'UNVERIFIED', ?, ?, ?)
  `).run(
    messageId, emergencyType, priority, 1, location, sourceNode,
    elderlyOrDisability, immediateRescue, status, receivedAt, acknowledgedAt, resolvedAt
  );
}

/**
 * The response-time stats are computed with SQLite's julianday(), which
 * involves floating-point day-fraction math - real, measured drift of a
 * few hundredths of a millisecond on an exact-minute difference is normal
 * SQLite behavior, not a bug. Comparing exactly would make this test
 * flaky for reasons that have nothing to do with the code being correct.
 */
function assertCloseMs(actual, expected, message) {
  assert.ok(
    Math.abs(actual - expected) < 5,
    `${message}: expected ~${expected}ms, got ${actual}ms (diff ${actual - expected}ms)`
  );
}

describe('analytics.getSummary', () => {
  it('counts active, critical-active, resolved, and total correctly', () => {
    const { db, models } = testDb;
    insertReportWithTimestamps(testDb, { messageId: 'M1', priority: 'CRITICAL', status: 'RECEIVED', receivedAt: '2026-01-01 00:00:00' });
    insertReportWithTimestamps(testDb, { messageId: 'M2', priority: 'LOW', status: 'RESOLVED', receivedAt: '2026-01-01 00:00:00' });
    insertReportWithTimestamps(testDb, { messageId: 'M3', priority: 'CRITICAL', status: 'RESOLVED', receivedAt: '2026-01-01 00:00:00' });

    const summary = models.analytics.getSummary();
    assert.equal(summary.totalReports, 3);
    assert.equal(summary.totalActive, 1);
    assert.equal(summary.totalCriticalActive, 1); // only M1 - M3 is resolved despite being CRITICAL
    assert.equal(summary.totalResolved, 2);
  });
});

describe('analytics.getDistribution', () => {
  it('groups by type and priority correctly', () => {
    const { db, models } = testDb;
    insertReportWithTimestamps(testDb, { messageId: 'M1', emergencyType: 'FIRE', priority: 'CRITICAL', receivedAt: '2026-01-01 00:00:00' });
    insertReportWithTimestamps(testDb, { messageId: 'M2', emergencyType: 'FIRE', priority: 'LOW', receivedAt: '2026-01-01 00:00:00' });
    insertReportWithTimestamps(testDb, { messageId: 'M3', emergencyType: 'MEDICAL', priority: 'LOW', receivedAt: '2026-01-01 00:00:00' });

    const dist = models.analytics.getDistribution();
    assert.equal(dist.byType.find((r) => r.type === 'FIRE').count, 2);
    assert.equal(dist.byPriority.find((r) => r.priority === 'CRITICAL').count, 1);
  });
});

describe('analytics.getResponseTimeStats', () => {
  it('computes correct avg/min/max durations using known timestamps', () => {
    const { db, models } = testDb;
    // Exactly 5 minutes (300000ms) received -> acknowledged
    insertReportWithTimestamps(testDb, { messageId: 'M1', receivedAt: '2026-01-01 00:00:00', acknowledgedAt: '2026-01-01 00:05:00' });
    // Exactly 10 minutes (600000ms)
    insertReportWithTimestamps(testDb, { messageId: 'M2', receivedAt: '2026-01-01 00:00:00', acknowledgedAt: '2026-01-01 00:10:00' });

    const stats = models.analytics.getResponseTimeStats();
    assert.equal(stats.receivedToAcknowledged.sampleSize, 2);
    assertCloseMs(stats.receivedToAcknowledged.avgMs, 450000, 'avgMs'); // (300000+600000)/2
    assertCloseMs(stats.receivedToAcknowledged.minMs, 300000, 'minMs');
    assertCloseMs(stats.receivedToAcknowledged.maxMs, 600000, 'maxMs');
  });

  it('excludes reports that have not reached the target stage', () => {
    const { db, models } = testDb;
    insertReportWithTimestamps(testDb, { messageId: 'M1', receivedAt: '2026-01-01 00:00:00' }); // never acknowledged

    const stats = models.analytics.getResponseTimeStats();
    assert.equal(stats.receivedToAcknowledged.sampleSize, 0);
    assert.equal(stats.receivedToAcknowledged.avgMs, null);
  });
});

describe('analytics.getDeliveryStats', () => {
  it('computes delivery success rate correctly', () => {
    const { models } = testDb;
    models.deliveryMetrics.recordMetric({ messageId: 'M1', deliveryStatus: 'DELIVERED', hopCount: 1, latencyMs: 100 });
    models.deliveryMetrics.recordMetric({ messageId: 'M2', deliveryStatus: 'DELIVERED', hopCount: 1, latencyMs: 200 });
    models.deliveryMetrics.recordMetric({ messageId: 'M3', deliveryStatus: 'FAILED', hopCount: 1 });

    const stats = models.analytics.getDeliveryStats();
    assert.equal(stats.totalMetrics, 3);
    assert.equal(stats.delivered, 2);
    assert.equal(stats.failed, 1);
    assert.equal(Math.round(stats.deliverySuccessRate * 10) / 10, 66.7);
  });

  it('returns null success rate when there are no metrics at all', () => {
    const { models } = testDb;
    const stats = models.analytics.getDeliveryStats();
    assert.equal(stats.totalMetrics, 0);
    assert.equal(stats.deliverySuccessRate, null);
  });
});

describe('analytics.getHotspots', () => {
  it('ranks locations by report count, descending', () => {
    const { db, models } = testDb;
    insertReportWithTimestamps(testDb, { messageId: 'M1', location: 'BUILDING_A', receivedAt: '2026-01-01 00:00:00' });
    insertReportWithTimestamps(testDb, { messageId: 'M2', location: 'BUILDING_A', receivedAt: '2026-01-01 00:00:00' });
    insertReportWithTimestamps(testDb, { messageId: 'M3', location: 'BUILDING_B', receivedAt: '2026-01-01 00:00:00' });

    const hotspots = models.analytics.getHotspots(10);
    assert.equal(hotspots[0].location, 'BUILDING_A');
    assert.equal(hotspots[0].count, 2);
  });
});

describe('analytics.getPeakHours', () => {
  it('zero-fills every hour of the day, even ones with no reports', () => {
    const { db, models } = testDb;
    insertReportWithTimestamps(testDb, { messageId: 'M1', receivedAt: '2026-01-01 05:00:00' });

    const peakHours = models.analytics.getPeakHours();
    assert.equal(peakHours.length, 24);
    assert.equal(peakHours[5].count, 1);
    assert.equal(peakHours[0].count, 0);
  });
});

describe('analytics.getNodeReliability', () => {
  it('counts reports per node correctly even when a message has multiple delivery_metrics rows', () => {
    // This is exactly the scenario that needed COUNT(DISTINCT report_id)
    // instead of a plain COUNT - a message can have more than one
    // delivery_metrics row (the original delivery, plus duplicate attempts).
    const { db, models } = testDb;
    insertReportWithTimestamps(testDb, { messageId: 'M1', sourceNode: 'NODE_A1', receivedAt: '2026-01-01 00:00:00' });

    // Three delivery_metrics rows for the SAME message (1 original + 2 duplicate attempts)
    models.deliveryMetrics.recordMetric({ messageId: 'M1', deliveryStatus: 'DELIVERED', duplicateCount: 0 });
    models.deliveryMetrics.recordMetric({ messageId: 'M1', deliveryStatus: 'DELIVERED', duplicateCount: 1 });
    models.deliveryMetrics.recordMetric({ messageId: 'M1', deliveryStatus: 'DELIVERED', duplicateCount: 1 });

    const reliability = models.analytics.getNodeReliability();
    const node = reliability.find((n) => n.nodeId === 'NODE_A1');
    assert.equal(node.reportsOriginated, 1); // NOT 3 - one report, despite 3 metric rows
    assert.equal(node.duplicatesObserved, 2); // sum of duplicate_count across all 3 rows
  });
});

describe('analytics.getFlagStats', () => {
  it('counts elderly/disability and immediate-rescue flags, total and active', () => {
    const { db, models } = testDb;
    insertReportWithTimestamps(testDb, { messageId: 'M1', elderlyOrDisability: 1, status: 'RECEIVED', receivedAt: '2026-01-01 00:00:00' });
    insertReportWithTimestamps(testDb, { messageId: 'M2', elderlyOrDisability: 1, status: 'RESOLVED', receivedAt: '2026-01-01 00:00:00' });
    insertReportWithTimestamps(testDb, { messageId: 'M3', immediateRescue: 1, status: 'RECEIVED', receivedAt: '2026-01-01 00:00:00' });

    const flags = models.analytics.getFlagStats();
    assert.equal(flags.elderlyOrDisabilityTotal, 2);
    assert.equal(flags.elderlyOrDisabilityActive, 1); // only M1 is not resolved
    assert.equal(flags.immediateRescueTotal, 1);
  });
});
