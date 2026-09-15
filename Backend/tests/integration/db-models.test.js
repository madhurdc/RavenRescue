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

describe('nodes model', () => {
  it('upsertNode creates a new node', () => {
    const { models } = testDb;
    const node = models.nodes.upsertNode({ nodeId: 'NODE_A1', nodeType: 'ACCESS', status: 'ONLINE', batteryStatus: 80 });
    assert.equal(node.node_id, 'NODE_A1');
    assert.equal(node.node_type, 'ACCESS');
    assert.equal(node.status, 'ONLINE');
    assert.equal(node.battery_status, 80);
  });

  it('upsertNode updates an existing node instead of creating a duplicate', () => {
    const { models } = testDb;
    models.nodes.upsertNode({ nodeId: 'NODE_A1', nodeType: 'ACCESS', status: 'ONLINE' });
    models.nodes.upsertNode({ nodeId: 'NODE_A1', nodeType: 'ACCESS', status: 'OFFLINE', batteryStatus: 42 });

    const all = models.nodes.getAllNodes();
    assert.equal(all.length, 1);
    assert.equal(all[0].status, 'OFFLINE');
    assert.equal(all[0].battery_status, 42);
  });

  it('getNodeById returns undefined for a node that does not exist', () => {
    assert.equal(testDb.models.nodes.getNodeById('NOPE'), undefined);
  });

  it('updateNodeStatus changes status', () => {
    const { models } = testDb;
    models.nodes.upsertNode({ nodeId: 'N1', nodeType: 'ACCESS', status: 'OFFLINE' });
    models.nodes.updateNodeStatus('N1', 'ONLINE');
    assert.equal(models.nodes.getNodeById('N1').status, 'ONLINE');
  });

  it('updateBatteryStatus updates just the battery field', () => {
    const { models } = testDb;
    models.nodes.upsertNode({ nodeId: 'N1', nodeType: 'ACCESS', status: 'ONLINE', batteryStatus: 50 });
    models.nodes.updateBatteryStatus('N1', 12);
    assert.equal(models.nodes.getNodeById('N1').battery_status, 12);
  });
});

describe('emergencyReports model', () => {
  beforeEach(() => {
    // The schema enforces source_node as a foreign key to nodes.node_id -
    // in production, ingestPacket.js always upserts the node before ever
    // creating a report, so tests need to respect that same invariant.
    testDb.models.nodes.upsertNode({ nodeId: 'NODE_A1', nodeType: 'ACCESS', status: 'ONLINE' });
  });

  function makeReport(overrides = {}) {
    return {
      messageId: 'MSG-1',
      emergencyType: 'MEDICAL',
      priority: 'CRITICAL',
      peopleCount: 3,
      location: 'BUILDING_A',
      sourceNode: 'NODE_A1',
      hopCount: 0,
      ...overrides,
    };
  }

  it('createReport stores a report and returns it with a generated report_id', () => {
    const { models } = testDb;
    const report = models.emergencyReports.createReport(makeReport());
    assert.ok(report.report_id > 0);
    assert.equal(report.message_id, 'MSG-1');
    assert.equal(report.status, 'RECEIVED'); // default
    assert.equal(report.verification_status, 'UNVERIFIED'); // default
  });

  it('enforces the priority CHECK constraint from schema.sql even if application validation is bypassed', () => {
    const { models } = testDb;
    assert.throws(() => {
      models.emergencyReports.createReport(makeReport({ priority: 'SUPER_URGENT' }));
    });
  });

  it('enforces the emergency_type CHECK constraint', () => {
    const { models } = testDb;
    assert.throws(() => {
      models.emergencyReports.createReport(makeReport({ emergencyType: 'ZOMBIE_ATTACK' }));
    });
  });

  it('enforces message_id uniqueness at the database level', () => {
    const { models } = testDb;
    models.emergencyReports.createReport(makeReport({ messageId: 'DUPLICATE' }));
    assert.throws(() => {
      models.emergencyReports.createReport(makeReport({ messageId: 'DUPLICATE' }));
    });
  });

  it('getReportByMessageId finds an existing report and returns undefined for a missing one', () => {
    const { models } = testDb;
    models.emergencyReports.createReport(makeReport({ messageId: 'FINDME' }));
    assert.ok(models.emergencyReports.getReportByMessageId('FINDME'));
    assert.equal(models.emergencyReports.getReportByMessageId('NOPE'), undefined);
  });

  it('getAllReports sorts CRITICAL first regardless of insertion order', () => {
    const { models } = testDb;
    models.emergencyReports.createReport(makeReport({ messageId: 'M1', priority: 'LOW' }));
    models.emergencyReports.createReport(makeReport({ messageId: 'M2', priority: 'CRITICAL' }));
    models.emergencyReports.createReport(makeReport({ messageId: 'M3', priority: 'MEDIUM' }));

    const all = models.emergencyReports.getAllReports();
    assert.equal(all[0].priority, 'CRITICAL');
    assert.equal(all[1].priority, 'MEDIUM');
    assert.equal(all[2].priority, 'LOW');
  });

  it('getAllReports filters by status, priority, emergencyType, and verificationStatus', () => {
    const { models } = testDb;
    models.emergencyReports.createReport(makeReport({ messageId: 'M1', priority: 'CRITICAL', emergencyType: 'FIRE' }));
    models.emergencyReports.createReport(makeReport({ messageId: 'M2', priority: 'LOW', emergencyType: 'MEDICAL' }));

    assert.equal(models.emergencyReports.getAllReports({ priority: 'CRITICAL' }).length, 1);
    assert.equal(models.emergencyReports.getAllReports({ emergencyType: 'MEDICAL' }).length, 1);
    assert.equal(models.emergencyReports.getAllReports({ status: 'RECEIVED' }).length, 2);
    assert.equal(models.emergencyReports.getAllReports({ verificationStatus: 'UNVERIFIED' }).length, 2);
    assert.equal(models.emergencyReports.getAllReports({ verificationStatus: 'VERIFIED' }).length, 0);
  });

  it('getAllReports respects limit and offset', () => {
    const { models } = testDb;
    for (let i = 0; i < 5; i += 1) {
      models.emergencyReports.createReport(makeReport({ messageId: `M${i}`, priority: 'LOW' }));
    }
    assert.equal(models.emergencyReports.getAllReports({ limit: 2 }).length, 2);
    const page1 = models.emergencyReports.getAllReports({ limit: 2, offset: 0 });
    const page2 = models.emergencyReports.getAllReports({ limit: 2, offset: 2 });
    assert.notEqual(page1[0].message_id, page2[0].message_id);
  });

  it('updateReportStatus stamps acknowledged_at when moving to ACKNOWLEDGED', () => {
    const { models } = testDb;
    const report = models.emergencyReports.createReport(makeReport());
    assert.equal(report.acknowledged_at, null);

    const updated = models.emergencyReports.updateReportStatus(report.report_id, 'ACKNOWLEDGED');
    assert.equal(updated.status, 'ACKNOWLEDGED');
    assert.ok(updated.acknowledged_at);
    assert.equal(updated.resolved_at, null);
  });

  it('updateReportStatus stamps resolved_at when moving to RESOLVED', () => {
    const { models } = testDb;
    const report = models.emergencyReports.createReport(makeReport());
    const updated = models.emergencyReports.updateReportStatus(report.report_id, 'RESOLVED');
    assert.equal(updated.status, 'RESOLVED');
    assert.ok(updated.resolved_at);
  });

  it('updateVerificationStatus and assignReport update independently of status', () => {
    const { models } = testDb;
    const report = models.emergencyReports.createReport(makeReport());

    const verified = models.emergencyReports.updateVerificationStatus(report.report_id, 'VERIFIED');
    assert.equal(verified.verification_status, 'VERIFIED');
    assert.equal(verified.status, 'RECEIVED'); // untouched

    const assigned = models.emergencyReports.assignReport(report.report_id, 'Coordinator A');
    assert.equal(assigned.assigned_to, 'Coordinator A');
  });
});

describe('messageLogs model', () => {
  beforeEach(() => {
    testDb.models.nodes.upsertNode({ nodeId: 'GATEWAY_C', nodeType: 'GATEWAY', status: 'ONLINE' });
  });

  it('addLog and getLogsForMessage return entries in chronological order', () => {
    const { models } = testDb;
    models.messageLogs.addLog({ messageId: 'M1', nodeId: 'GATEWAY_C', eventType: 'RECEIVED' });
    models.messageLogs.addLog({ messageId: 'M1', nodeId: 'GATEWAY_C', eventType: 'DUPLICATE_IGNORED' });
    models.messageLogs.addLog({ messageId: 'M2', nodeId: 'GATEWAY_C', eventType: 'RECEIVED' });

    const logsForM1 = models.messageLogs.getLogsForMessage('M1');
    assert.equal(logsForM1.length, 2);
    assert.equal(logsForM1[0].event_type, 'RECEIVED');
    assert.equal(logsForM1[1].event_type, 'DUPLICATE_IGNORED');
  });

  it('getRecentLogs respects the limit', () => {
    const { models } = testDb;
    for (let i = 0; i < 5; i += 1) {
      models.messageLogs.addLog({ messageId: `M${i}`, nodeId: 'GATEWAY_C', eventType: 'RECEIVED' });
    }
    assert.equal(models.messageLogs.getRecentLogs(3).length, 3);
  });
});

describe('deliveryMetrics model', () => {
  it('recordMetric and getMetricsForMessage round-trip correctly', () => {
    const { models } = testDb;
    models.deliveryMetrics.recordMetric({
      messageId: 'M1', hopCount: 2, latencyMs: 340, duplicateCount: 0, deliveryStatus: 'DELIVERED', packetSizeRaw: 210,
    });
    const metrics = models.deliveryMetrics.getMetricsForMessage('M1');
    assert.equal(metrics.length, 1);
    assert.equal(metrics[0].hop_count, 2);
    assert.equal(metrics[0].latency_ms, 340);
  });

  it('getAllMetrics respects the limit', () => {
    const { models } = testDb;
    for (let i = 0; i < 5; i += 1) {
      models.deliveryMetrics.recordMetric({ messageId: `M${i}`, deliveryStatus: 'DELIVERED' });
    }
    assert.equal(models.deliveryMetrics.getAllMetrics(3).length, 3);
  });
});

describe('syncQueue model', () => {
  it('enqueue and getPending round-trip, and markSynced only affects the given ids', () => {
    const { models } = testDb;
    models.syncQueue.enqueue({ tableName: 'emergency_reports', recordId: '1', operation: 'INSERT', payload: { a: 1 } });
    models.syncQueue.enqueue({ tableName: 'nodes', recordId: 'N1', operation: 'UPDATE', payload: { status: 'ONLINE' } });
    models.syncQueue.enqueue({ tableName: 'nodes', recordId: 'N2', operation: 'UPDATE' });

    const pending = models.syncQueue.getPending();
    assert.equal(pending.length, 3);
    assert.equal(JSON.parse(pending[0].payload_json).a, 1);

    models.syncQueue.markSynced([pending[0].id, pending[1].id]);

    const stillPending = models.syncQueue.getPending();
    assert.equal(stillPending.length, 1);
    assert.equal(stillPending[0].id, pending[2].id);
  });

  it('markSynced with an empty array does nothing and does not throw', () => {
    const { models } = testDb;
    models.syncQueue.enqueue({ tableName: 'nodes', recordId: 'N1', operation: 'UPDATE' });
    models.syncQueue.markSynced([]);
    assert.equal(models.syncQueue.getPending().length, 1);
  });
});
