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
        `Cloud reference server exited early (code ${child.exitCode}). Output:\n${child.__logs.join('')}`
      );
    }
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Cloud reference server did not become healthy within ${timeoutMs}ms. Output:\n${child.__logs.join('')}`);
}

/**
 * Spawns the REAL cloud-sync-reference server as a genuine child process,
 * mirroring exactly how a user would run it in a second terminal.
 */
async function startCloudReferenceServer(envOverrides = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-reference-system-test-'));
  const dbPath = path.join(tmpDir, 'cloud.db');
  const port = await findFreePort();

  const child = spawn(
    process.execPath,
    [path.join(__dirname, '../../cloud-sync-reference/server.js')],
    {
      cwd: path.join(__dirname, '../../cloud-sync-reference'),
      env: {
        ...process.env,
        PORT: String(port),
        CLOUD_API_KEY: '',
        CLOUD_DB_PATH: dbPath,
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
  await waitForHealth(baseUrl, child);

  async function stop() {
    child.kill();
    await new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once('exit', resolve);
    });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return { baseUrl, port, dbPath, child, logs, stop };
}

module.exports = { startCloudReferenceServer };
