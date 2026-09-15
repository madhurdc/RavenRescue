const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { EventEmitter } = require('events');
const { mockModule, unmockModule } = require('../helpers/mockModule');

const DB_MODELS_PATH = path.join(__dirname, '../../src/db/models/index.js');
const EVENT_BUS_PATH = path.join(__dirname, '../../src/utils/eventBus.js');
const CONFIG_PATH = path.join(__dirname, '../../src/config/index.js');
const MONITOR_PATH = path.join(__dirname, '../../src/services/nodeHealthMonitor.js');

function toSqliteString(date) {
  return date.toISOString().replace('T', ' ').replace(/\..+/, '');
}

function setup(allNodes) {
  const updateStatusCalls = [];
  const fakeNodes = {
    getAllNodes: () => allNodes,
    updateNodeStatus: (nodeId, status) => { updateStatusCalls.push({ nodeId, status }); },
    getNodeById: (nodeId) => ({ ...allNodes.find((n) => n.node_id === nodeId), status: 'OFFLINE' }),
  };

  const events = [];
  const fakeEventBus = new EventEmitter();
  const originalEmit = fakeEventBus.emit.bind(fakeEventBus);
  fakeEventBus.emit = (name, payload) => { events.push({ name, payload }); return originalEmit(name, payload); };

  mockModule(DB_MODELS_PATH, { nodes: fakeNodes });
  mockModule(EVENT_BUS_PATH, fakeEventBus);
  mockModule(CONFIG_PATH, { nodeHealth: { checkIntervalMs: 999999, offlineThresholdMs: 20000 } });
  unmockModule(MONITOR_PATH);
  const { checkNodeHealth } = require('../../src/services/nodeHealthMonitor');

  return { checkNodeHealth, updateStatusCalls, events };
}

describe('checkNodeHealth', () => {
  it('flips an ONLINE node to OFFLINE if it has been silent past the threshold', () => {
    const staleTime = toSqliteString(new Date(Date.now() - 60000)); // 60s ago, threshold is 20s
    const { checkNodeHealth, updateStatusCalls, events } = setup([
      { node_id: 'NODE_A1', status: 'ONLINE', last_seen: staleTime },
    ]);

    checkNodeHealth();

    assert.equal(updateStatusCalls.length, 1);
    assert.deepEqual(updateStatusCalls[0], { nodeId: 'NODE_A1', status: 'OFFLINE' });
    assert.ok(events.some((e) => e.name === 'node:updated'));
  });

  it('leaves a recently-seen ONLINE node untouched', () => {
    const recentTime = toSqliteString(new Date(Date.now() - 1000)); // 1s ago
    const { checkNodeHealth, updateStatusCalls, events } = setup([
      { node_id: 'NODE_A1', status: 'ONLINE', last_seen: recentTime },
    ]);

    checkNodeHealth();

    assert.equal(updateStatusCalls.length, 0);
    assert.equal(events.length, 0);
  });

  it('skips nodes that are already OFFLINE', () => {
    const staleTime = toSqliteString(new Date(Date.now() - 999999));
    const { checkNodeHealth, updateStatusCalls } = setup([
      { node_id: 'NODE_A1', status: 'OFFLINE', last_seen: staleTime },
    ]);

    checkNodeHealth();
    assert.equal(updateStatusCalls.length, 0);
  });

  it('skips a node with no last_seen value at all', () => {
    const { checkNodeHealth, updateStatusCalls } = setup([
      { node_id: 'NODE_A1', status: 'ONLINE', last_seen: null },
    ]);

    checkNodeHealth();
    assert.equal(updateStatusCalls.length, 0);
  });

  it('handles multiple nodes independently in one sweep', () => {
    const stale = toSqliteString(new Date(Date.now() - 60000));
    const recent = toSqliteString(new Date(Date.now() - 1000));
    const { checkNodeHealth, updateStatusCalls } = setup([
      { node_id: 'STALE_NODE', status: 'ONLINE', last_seen: stale },
      { node_id: 'FRESH_NODE', status: 'ONLINE', last_seen: recent },
      { node_id: 'ALREADY_OFFLINE', status: 'OFFLINE', last_seen: stale },
    ]);

    checkNodeHealth();

    assert.equal(updateStatusCalls.length, 1);
    assert.equal(updateStatusCalls[0].nodeId, 'STALE_NODE');
  });
});
