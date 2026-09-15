const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForHealth(baseUrl, child, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(
        `Server process exited early (code ${child.exitCode}) before becoming healthy. Output:\n${child.__logs.join('')}`
      );
    }
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return;
    } catch {
      // Not up yet - keep polling.
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server did not become healthy within ${timeoutMs}ms. Output:\n${child.__logs.join('')}`);
}

/**
 * Spawns the REAL emergency-backend server (`node src/server.js`) as an
 * actual OS child process - not a require() of app.js in-process - so
 * system tests exercise exactly what `npm start` runs, over a real
 * ephemeral port with a real, isolated temporary SQLite file. The packet
 * simulator and node-health sweep are disabled by default so tests get
 * fully deterministic control via POST /api/ingest.
 */
async function startServer(envOverrides = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'emergency-backend-system-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const port = await findFreePort();

  const child = spawn(
    process.execPath,
    [path.join(__dirname, '../../src/server.js')],
    {
      env: {
        ...process.env,
        PORT: String(port),
        DB_PATH: dbPath,
        NODE_ENV: 'test',
        INGESTION_MODE: 'disabled',
        CLOUD_SYNC_ENABLED: 'false',
        NODE_HEALTH_CHECK_INTERVAL_MS: '999999999',
        ...envOverrides,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  const logs = [];
  child.__logs = logs;
  child.stdout.on('data', (d) => logs.push(d.toString()));
  child.stderr.on('data', (d) => logs.push(d.toString()));

  const baseUrl = `http://localhost:${port}`;
  const wsUrl = `ws://localhost:${port}/ws`;

  await waitForHealth(baseUrl, child);

  async function stop() {
    child.kill();
    await new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once('exit', resolve);
    });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return { baseUrl, wsUrl, port, dbPath, child, logs, stop };
}

module.exports = { startServer };
