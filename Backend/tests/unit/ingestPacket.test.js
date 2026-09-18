const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { EventEmitter } = require('events');
const { mockModule, unmockModule } = require('../helpers/mockModule');

const DB_MODELS_PATH = path.join(__dirname, '../../src/db/models/index.js');
const EVENT_BUS_PATH = path.join(__dirname, '../../src/utils/eventBus.js');
const CONFIG_PATH = path.join(__dirname, '../../src/config/index.js');
const INGEST_PACKET_PATH = path.join(__dirname, '../../src/ingestion/ingestPacket.js');

const VALID_PACKET = {
  messageId: 'A1023',
  sourceNode: 'NODE_A',
  type: 'MEDICAL',
  priority: 'CRITICAL',
  peopleCount: 3,
  location: 'BUILDING_A',
  hopCount: 1,
};

/** Builds a fresh set of db/models spies and wires up ingestPacket.js against them. */
function setup({ existingReport = null } = {}) {
  const calls = {
    upsertNode: [],
    createReport: [],
    addLog: [],
    recordMetric: [],
    enqueue: [],
  };

  const fakeReport = { report_id: 99, message_id: VALID_PACKET.messageId, status: 'RECEIVED' };

  const fakeModels = {
    nodes: {
      upsertNode: (args) => { calls.upsertNode.push(args); },
    },
    emergencyReports: {
      getReportByMessageId: () => existingReport,
      findRecentByLocationAndType: () => null,
      createReport: (args) => { calls.createReport.push(args); return fakeReport; },
    },
    messageLogs: {
      addLog: (args) => { calls.addLog.push(args); },
    },
    deliveryMetrics: {
      recordMetric: (args) => { calls.recordMetric.push(args); },
    },
    syncQueue: {
      enqueue: (args) => { calls.enqueue.push(args); },
    },
  };

  const events = [];
  const fakeEventBus = new EventEmitter();
  const originalEmit = fakeEventBus.emit.bind(fakeEventBus);
  fakeEventBus.emit = (name, payload) => { events.push({ name, payload }); return originalEmit(name, payload); };

  const fakeConfig = {
    ingestion: { gatewayNodeId: 'GATEWAY_C', expiryTtlMs: 300000 },
  };

  mockModule(DB_MODELS_PATH, fakeModels);
  mockModule(EVENT_BUS_PATH, fakeEventBus);
  mockModule(CONFIG_PATH, fakeConfig);
  unmockModule(INGEST_PACKET_PATH); // force a fresh require so it picks up the mocks above
  const { ingestPacket } = require('../../src/ingestion/ingestPacket');

  return { ingestPacket, calls, events, fakeReport };
}

describe('ingestPacket', () => {
  it('rejects an invalid packet without touching the database', () => {
    const { ingestPacket, calls, events } = setup();
    const result = ingestPacket({ messageId: 'A1' }); // missing required fields

    assert.equal(result.status, 'INVALID');
    assert.ok(result.errors.length > 0);
    assert.equal(calls.createReport.length, 0);
    assert.equal(calls.upsertNode.length, 0);
    assert.ok(events.some((e) => e.name === 'packet:invalid'));
  });

  it('stores a new valid packet and emits report:new', () => {
    const { ingestPacket, calls, events, fakeReport } = setup();
    const result = ingestPacket(VALID_PACKET);

    assert.equal(result.status, 'CREATED');
    assert.equal(result.report, fakeReport);

    // Both the gateway node and the source node should be marked online
    assert.equal(calls.upsertNode.length, 2);
    assert.ok(calls.upsertNode.some((n) => n.nodeId === 'GATEWAY_C' && n.nodeType === 'GATEWAY'));
    assert.ok(calls.upsertNode.some((n) => n.nodeId === 'NODE_A' && n.nodeType === 'ACCESS'));

    assert.equal(calls.createReport.length, 1);
    assert.equal(calls.createReport[0].messageId, 'A1023');
    assert.equal(calls.createReport[0].priority, 'CRITICAL');

    assert.equal(calls.addLog.length, 1);
    assert.equal(calls.addLog[0].eventType, 'RECEIVED');

    assert.equal(calls.recordMetric.length, 1);
    assert.equal(calls.recordMetric[0].duplicateCount, 0);

    assert.equal(calls.enqueue.length, 1);
    assert.equal(calls.enqueue[0].operation, 'INSERT');

    assert.ok(events.some((e) => e.name === 'report:new'));
  });

  it('defaults an expiry time when the packet does not supply one', () => {
    const { ingestPacket, calls } = setup();
    ingestPacket(VALID_PACKET);
    assert.ok(calls.createReport[0].expiryTime); // should be a non-null generated ISO string
  });

  it('detects a duplicate message and does not create a second report', () => {
    const existingReport = { report_id: 5, message_id: 'A1023', status: 'RECEIVED' };
    const { ingestPacket, calls, events } = setup({ existingReport });

    const result = ingestPacket(VALID_PACKET);

    assert.equal(result.status, 'DUPLICATE');
    assert.equal(result.report, existingReport);
    assert.equal(calls.createReport.length, 0); // no new report row

    assert.equal(calls.addLog.length, 1);
    assert.equal(calls.addLog[0].eventType, 'DUPLICATE_IGNORED');

    assert.equal(calls.recordMetric.length, 1);
    assert.equal(calls.recordMetric[0].duplicateCount, 1);

    assert.ok(events.some((e) => e.name === 'packet:duplicate'));
    assert.ok(!events.some((e) => e.name === 'report:new'));
  });
});
