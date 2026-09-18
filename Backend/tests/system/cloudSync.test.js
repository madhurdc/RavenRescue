const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/testServer');
const { startCloudReferenceServer } = require('../helpers/testCloudServer');

let backend;
let cloud;

before(async () => {
  cloud = await startCloudReferenceServer();
  backend = await startServer({
    CLOUD_SYNC_ENABLED: 'true',
    CLOUD_SYNC_API_URL: cloud.baseUrl,
    CLOUD_SYNC_INTERVAL_MS: '999999999', // effectively off - tests trigger pushes manually
  });
});

after(async () => {
  await backend.stop();
  await cloud.stop();
});

describe('cloud sync end-to-end across two real, independently-running processes', () => {
  it('a newly ingested report queues for sync but has not been pushed yet', async () => {
    await fetch(`${backend.baseUrl}/api/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messageId: 'CLOUD-1',
        sourceNode: 'NODE_A1',
        type: 'FIRE',
        priority: 'LOW',
        peopleCount: 1,
        location: 'BUILDING_B',
        hopCount: 0,
      }),
    });

    const status = await (await fetch(`${backend.baseUrl}/api/sync/status`)).json();
    assert.ok(status.pendingCount >= 1);

    const synced = await (await fetch(`${cloud.baseUrl}/synced`)).json();
    assert.equal(synced.records.length, 0); // nothing pushed yet - interval is effectively disabled
  });

  it('a manually triggered push actually delivers the record to the real cloud process', async () => {
    const triggerRes = await fetch(`${backend.baseUrl}/api/sync/trigger`, { method: 'POST' });
    assert.equal(triggerRes.status, 200);
    const triggerBody = await triggerRes.json();
    assert.equal(triggerBody.status, 'OK');
    assert.ok(triggerBody.pushed >= 1);

    const synced = await (await fetch(`${cloud.baseUrl}/synced`)).json();
    const record = synced.records.find((r) => {
      const payload = r.payload_json ? JSON.parse(r.payload_json) : null;
      return payload && payload.message_id === 'CLOUD-1';
    });
    assert.ok(record, 'the CLOUD-1 report should have arrived on the reference cloud server');
    assert.equal(record.source_table, 'emergency_reports');
    assert.equal(record.operation, 'INSERT');
  });

  it('the pushed record is no longer pending locally, and status reflects success', async () => {
    const status = await (await fetch(`${backend.baseUrl}/api/sync/status`)).json();
    assert.equal(status.lastResult, 'success');

    // The specific row that was just pushed should no longer be pending -
    // though the pendingCount could be non-zero again if a background
    // status/verification update queued something new in the meantime.
    const triggerAgain = await fetch(`${backend.baseUrl}/api/sync/trigger`, { method: 'POST' });
    const body = await triggerAgain.json();
    assert.equal(body.pushed, 0); // nothing left to push - already synced
  });

  it('handles the cloud being unreachable cleanly, without losing queued data', async () => {
    // A second, independent backend instance pointed at a port nothing is
    // listening on. Grabbed and released via the OS rather than guessed
    // by arithmetic (e.g. "backend.port + 1"), since OS ephemeral port
    // allocation is often sequential enough that a guessed port can
    // coincidentally collide with another real server in this same test run.
    const net = require('node:net');
    const unreachablePort = await new Promise((resolve, reject) => {
      const srv = net.createServer();
      srv.listen(0, () => {
        const { port } = srv.address();
        srv.close(() => resolve(port));
      });
      srv.on('error', reject);
    });

    const isolatedBackend = await startServer({
      CLOUD_SYNC_ENABLED: 'true',
      CLOUD_SYNC_API_URL: `http://localhost:${unreachablePort}`,
      CLOUD_SYNC_INTERVAL_MS: '999999999',
    });

    try {
      await fetch(`${isolatedBackend.baseUrl}/api/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId: 'CLOUD-UNREACHABLE-1',
          sourceNode: 'NODE_A1',
          type: 'TRAPPED',
          priority: 'CRITICAL',
          peopleCount: 1,
          location: 'BUILDING_C',
          hopCount: 0,
        }),
      });

      const failedTrigger = await fetch(`${isolatedBackend.baseUrl}/api/sync/trigger`, { method: 'POST' });
      assert.equal(failedTrigger.status, 502); // handled cleanly, not a crash
      const failedBody = await failedTrigger.json();
      assert.equal(failedBody.status, 'ERROR');

      const status = await (await fetch(`${isolatedBackend.baseUrl}/api/sync/status`)).json();
      assert.ok(status.pendingCount >= 1); // nothing lost - still queued for next attempt
      assert.equal(status.lastResult, 'error');
    } finally {
      await isolatedBackend.stop();
    }
  });
});
