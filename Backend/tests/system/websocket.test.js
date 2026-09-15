const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const WebSocket = require('ws');
const { startServer } = require('../helpers/testServer');

let server;

before(async () => {
  server = await startServer();
});

after(async () => {
  await server.stop();
});

/** Resolves with the first message matching `predicate`, or rejects on timeout. */
function waitForMessage(ws, predicate, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.removeListener('message', onMessage);
      reject(new Error('Timed out waiting for expected WebSocket message'));
    }, timeoutMs);

    function onMessage(raw) {
      const msg = JSON.parse(raw.toString());
      if (predicate(msg)) {
        clearTimeout(timer);
        ws.removeListener('message', onMessage);
        resolve(msg);
      }
    }
    ws.on('message', onMessage);
  });
}

function openSocket(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

describe('WebSocket real-time updates against the real running server', () => {
  it('sends an INIT snapshot immediately on connect', async () => {
    const ws = await openSocket(server.wsUrl);
    const init = await waitForMessage(ws, (m) => m.type === 'INIT');
    assert.ok(Array.isArray(init.data.reports));
    assert.ok(Array.isArray(init.data.nodes));
    ws.close();
  });

  it('broadcasts report:new the instant a report is ingested via the REST API', async () => {
    const ws = await openSocket(server.wsUrl);
    await waitForMessage(ws, (m) => m.type === 'INIT');

    const eventPromise = waitForMessage(ws, (m) => m.type === 'report:new' && m.data.message_id === 'WS-1');

    await fetch(`${server.baseUrl}/api/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messageId: 'WS-1', sourceNode: 'NODE_A1', type: 'FIRE', priority: 'LOW',
        peopleCount: 1, location: 'BUILDING_A', hopCount: 0,
      }),
    });

    const event = await eventPromise;
    assert.equal(event.data.priority, 'LOW');
    ws.close();
  });

  it('broadcasts report:updated the instant a status changes via the REST API', async () => {
    const ws = await openSocket(server.wsUrl);
    await waitForMessage(ws, (m) => m.type === 'INIT');

    const report = await (await fetch(`${server.baseUrl}/api/reports/by-message/WS-1`)).json();
    const eventPromise = waitForMessage(ws, (m) => m.type === 'report:updated' && m.data.report_id === report.report_id);

    await fetch(`${server.baseUrl}/api/reports/${report.report_id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ACKNOWLEDGED' }),
    });

    const event = await eventPromise;
    assert.equal(event.data.status, 'ACKNOWLEDGED');
    ws.close();
  });

  it('broadcasts packet:duplicate when the same messageId is ingested twice', async () => {
    const ws = await openSocket(server.wsUrl);
    await waitForMessage(ws, (m) => m.type === 'INIT');

    const packet = {
      messageId: 'WS-2', sourceNode: 'NODE_A1', type: 'MEDICAL', priority: 'MEDIUM',
      peopleCount: 1, location: 'BUILDING_B', hopCount: 0,
    };
    await fetch(`${server.baseUrl}/api/ingest`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(packet),
    });

    const eventPromise = waitForMessage(ws, (m) => m.type === 'packet:duplicate' && m.data.messageId === 'WS-2');
    await fetch(`${server.baseUrl}/api/ingest`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(packet),
    });

    await eventPromise;
    ws.close();
  });
});
