const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/testServer');

let server;

before(async () => {
  server = await startServer();
});

after(async () => {
  await server.stop();
});

function ingest(baseUrl, packet) {
  return fetch(`${baseUrl}/api/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(packet),
  });
}

describe('full report lifecycle, driven entirely through real HTTP against the real running server', () => {
  it('the health check reports a connected database', async () => {
    const res = await fetch(`${server.baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.dbConnected, true);
  });

  it('ingests a new report and it shows up via the REST API', async () => {
    const res = await ingest(server.baseUrl, {
      messageId: 'SYS-1',
      sourceNode: 'NODE_A1',
      type: 'MEDICAL',
      priority: 'CRITICAL',
      peopleCount: 2,
      location: 'BUILDING_A',
      hopCount: 0,
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.status, 'CREATED');
    assert.equal(body.report.message_id, 'SYS-1');

    const listRes = await fetch(`${server.baseUrl}/api/reports`);
    const list = await listRes.json();
    assert.ok(list.reports.some((r) => r.message_id === 'SYS-1'));
  });

  it('rejects a re-ingested duplicate messageId instead of creating a second report', async () => {
    const res = await ingest(server.baseUrl, {
      messageId: 'SYS-1',
      sourceNode: 'NODE_A1',
      type: 'MEDICAL',
      priority: 'CRITICAL',
      peopleCount: 2,
      location: 'BUILDING_A',
      hopCount: 0,
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'DUPLICATE');

    const listRes = await fetch(`${server.baseUrl}/api/reports`);
    const list = await listRes.json();
    assert.equal(list.reports.filter((r) => r.message_id === 'SYS-1').length, 1);
  });

  it('rejects a malformed packet with 400 and a clean JSON error, not a crash', async () => {
    const res = await ingest(server.baseUrl, { messageId: 'BAD-1' }); // missing required fields
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.status, 'INVALID');
    assert.ok(body.errors.length > 0);
  });

  it('walks the report through its full status and verification lifecycle', async () => {
    const found = await fetch(`${server.baseUrl}/api/reports/by-message/SYS-1`);
    const report = await found.json();
    const id = report.report_id;

    const ack = await fetch(`${server.baseUrl}/api/reports/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ACKNOWLEDGED' }),
    });
    assert.equal(ack.status, 200);
    const ackBody = await ack.json();
    assert.equal(ackBody.status, 'ACKNOWLEDGED');
    assert.ok(ackBody.acknowledged_at);

    const verify = await fetch(`${server.baseUrl}/api/reports/${id}/verification`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verificationStatus: 'VERIFIED' }),
    });
    assert.equal((await verify.json()).verification_status, 'VERIFIED');

    const assign = await fetch(`${server.baseUrl}/api/reports/${id}/assign`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignedTo: 'Coordinator A' }),
    });
    assert.equal((await assign.json()).assigned_to, 'Coordinator A');

    const resolve = await fetch(`${server.baseUrl}/api/reports/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'RESOLVED' }),
    });
    const resolved = await resolve.json();
    assert.equal(resolved.status, 'RESOLVED');
    assert.ok(resolved.resolved_at);
  });

  it('the journey view reflects the report plus its log trail and metrics together', async () => {
    const found = await fetch(`${server.baseUrl}/api/reports/by-message/SYS-1`);
    const report = await found.json();

    const journeyRes = await fetch(`${server.baseUrl}/api/reports/${report.report_id}/journey`);
    const journey = await journeyRes.json();
    assert.equal(journey.report.message_id, 'SYS-1');
    assert.ok(journey.logs.some((l) => l.event_type === 'RECEIVED'));
    assert.ok(journey.metrics.length > 0);
  });

  it('reflects the resolved report in analytics', async () => {
    const res = await fetch(`${server.baseUrl}/api/analytics/summary`);
    const summary = await res.json();
    assert.ok(summary.totalResolved >= 1);
  });

  it('includes the report in the CSV export', async () => {
    const res = await fetch(`${server.baseUrl}/api/export/reports.csv`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/csv/);
    const csv = await res.text();
    assert.ok(csv.includes('SYS-1'));
  });

  it('generates a PDF incident summary without error', async () => {
    const res = await fetch(`${server.baseUrl}/api/export/incident-summary.pdf`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/pdf');
    const buf = await res.arrayBuffer();
    assert.ok(buf.byteLength > 100); // a real PDF, not an empty/error response
  });

  it('shows the report queued for cloud sync', async () => {
    const res = await fetch(`${server.baseUrl}/api/sync/status`);
    const status = await res.json();
    assert.ok(status.pendingCount >= 1);
  });

  it('returns a clean JSON 404 for an unknown route, not HTML', async () => {
    const res = await fetch(`${server.baseUrl}/api/nonexistent`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.ok(body.error);
  });

  it('returns a clean JSON 400 for malformed request bodies, not a crash', async () => {
    const res = await fetch(`${server.baseUrl}/api/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not valid json',
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.error);
  });

  it('node health reflects the access node that originated the report', async () => {
    const res = await fetch(`${server.baseUrl}/api/nodes`);
    const body = await res.json();
    assert.ok(body.nodes.some((n) => n.node_id === 'NODE_A1' && n.status === 'ONLINE'));
    assert.ok(body.nodes.some((n) => n.node_id === 'GATEWAY_C'));
  });
});
