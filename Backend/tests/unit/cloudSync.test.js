const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { mockModule, unmockModule } = require('../helpers/mockModule');

const DB_MODELS_PATH = path.join(__dirname, '../../src/db/models/index.js');
const CONFIG_PATH = path.join(__dirname, '../../src/config/index.js');
const CLOUD_SYNC_PATH = path.join(__dirname, '../../src/services/cloudSync.js');

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
});

function setup({ pendingRows, apiKey = '' } = {}) {
  const markSyncedCalls = [];
  const fakeSyncQueue = {
    getPending: () => pendingRows,
    markSynced: (ids) => { markSyncedCalls.push(ids); },
  };

  mockModule(DB_MODELS_PATH, { syncQueue: fakeSyncQueue });
  mockModule(CONFIG_PATH, {
    cloudSync: { enabled: true, intervalMs: 999999, apiUrl: 'http://fake-cloud.test', apiKey, batchSize: 50 },
  });
  unmockModule(CLOUD_SYNC_PATH);
  const cloudSync = require('../../src/services/cloudSync');

  return { cloudSync, markSyncedCalls };
}

describe('cloudSync.pushPendingBatch', () => {
  it('does nothing and calls fetch zero times when there is nothing pending', async () => {
    const { cloudSync, markSyncedCalls } = setup({ pendingRows: [] });
    let fetchCalls = 0;
    global.fetch = async () => { fetchCalls += 1; return { ok: true }; };

    const result = await cloudSync.pushPendingBatch();

    assert.equal(result.pushed, 0);
    assert.equal(fetchCalls, 0);
    assert.equal(markSyncedCalls.length, 0);
  });

  it('pushes pending rows and marks them synced on success', async () => {
    const pendingRows = [
      { id: 1, table_name: 'emergency_reports', record_id: '5', operation: 'INSERT', payload_json: '{"a":1}', created_at: '2026-01-01 00:00:00' },
      { id: 2, table_name: 'nodes', record_id: 'NODE_A', operation: 'UPDATE', payload_json: null, created_at: '2026-01-01 00:01:00' },
    ];
    const { cloudSync, markSyncedCalls } = setup({ pendingRows });

    let capturedUrl, capturedBody, capturedHeaders;
    global.fetch = async (url, options) => {
      capturedUrl = url;
      capturedBody = JSON.parse(options.body);
      capturedHeaders = options.headers;
      return { ok: true, status: 200 };
    };

    const result = await cloudSync.pushPendingBatch();

    assert.equal(result.pushed, 2);
    assert.equal(capturedUrl, 'http://fake-cloud.test/sync/push');
    assert.equal(capturedBody.records.length, 2);
    assert.equal(capturedBody.records[0].tableName, 'emergency_reports');
    assert.deepEqual(capturedBody.records[0].payload, { a: 1 });
    assert.equal(capturedBody.records[1].payload, null); // null payload_json -> null, not a crash
    assert.equal(capturedHeaders['X-API-Key'], undefined); // no key configured

    assert.equal(markSyncedCalls.length, 1);
    assert.deepEqual(markSyncedCalls[0], [1, 2]);
  });

  it('sends the X-API-Key header when one is configured', async () => {
    const { cloudSync } = setup({
      pendingRows: [{ id: 1, table_name: 'nodes', record_id: 'N', operation: 'UPDATE', payload_json: '{}', created_at: 'x' }],
      apiKey: 'secret-123',
    });
    let capturedHeaders;
    global.fetch = async (url, options) => { capturedHeaders = options.headers; return { ok: true }; };

    await cloudSync.pushPendingBatch();
    assert.equal(capturedHeaders['X-API-Key'], 'secret-123');
  });

  it('throws and does not mark anything synced when the cloud is unreachable', async () => {
    const { cloudSync, markSyncedCalls } = setup({
      pendingRows: [{ id: 1, table_name: 'nodes', record_id: 'N', operation: 'UPDATE', payload_json: '{}', created_at: 'x' }],
    });
    global.fetch = async () => { throw new Error('fetch failed'); };

    await assert.rejects(() => cloudSync.pushPendingBatch(), /fetch failed/);
    assert.equal(markSyncedCalls.length, 0);
  });

  it('throws and does not mark anything synced when the cloud responds with an error status', async () => {
    const { cloudSync, markSyncedCalls } = setup({
      pendingRows: [{ id: 1, table_name: 'nodes', record_id: 'N', operation: 'UPDATE', payload_json: '{}', created_at: 'x' }],
    });
    global.fetch = async () => ({ ok: false, status: 500 });

    await assert.rejects(() => cloudSync.pushPendingBatch(), /HTTP 500/);
    assert.equal(markSyncedCalls.length, 0);
  });
});

describe('cloudSync status tracking', () => {
  it('reflects success and error outcomes via getSyncStatus after startCloudSync ticks', async () => {
    const { cloudSync } = setup({
      pendingRows: [{ id: 1, table_name: 'nodes', record_id: 'N', operation: 'UPDATE', payload_json: '{}', created_at: 'x' }],
    });
    global.fetch = async () => { throw new Error('offline'); };

    const handle = cloudSync.startCloudSync(); // fires one immediate tick
    await new Promise((r) => setTimeout(r, 50));
    clearInterval(handle);

    const status = cloudSync.getSyncStatus();
    assert.equal(status.lastResult, 'error');
    assert.equal(status.lastError, 'offline');
  });
});
