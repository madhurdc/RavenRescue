const fs = require('fs');
const os = require('os');
const path = require('path');

// Every file that caches a reference to the db connection or reads DB_PATH
// at require-time. All of these need their require.cache entries cleared
// before each fresh test database, or they'd keep pointing at the
// previous (closed) connection.
const RELOADABLE_MODULES = [
  '../../src/config',
  '../../src/db',
  '../../src/db/models',
  '../../src/db/models/nodes',
  '../../src/db/models/emergencyReports',
  '../../src/db/models/messageLogs',
  '../../src/db/models/deliveryMetrics',
  '../../src/db/models/syncQueue',
  '../../src/db/models/analytics',
].map((p) => require.resolve(p));

function clearDbModuleCache() {
  for (const resolved of RELOADABLE_MODULES) {
    delete require.cache[resolved];
  }
}

/**
 * Creates a fresh temporary SQLite file and points DB_PATH at it, then
 * requires the REAL db/index.js and db/models - the actual production
 * code path, unmocked - so integration tests exercise exactly what runs
 * in production, just against a throwaway file instead of the real
 * database.
 *
 * Call cleanup() when done (typically in afterEach) to close the
 * connection, delete the temp file, and clear the cache again so the
 * next test gets a fully independent database.
 */
function createTestDb() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'emergency-backend-test-'));
  const dbPath = path.join(tmpDir, 'test.db');

  try {
    process.env.DB_PATH = dbPath;
    clearDbModuleCache();

    const { runMigrations, db } = require('../../src/db');
    runMigrations();
    const models = require('../../src/db/models');

    function cleanup() {
      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
      clearDbModuleCache();
    }

    return { db, models, dbPath, cleanup };
  } catch (err) {
    // Setup failed partway through (e.g. a missing dependency, or a
    // schema/migration error) - don't leak the temp dir we already
    // created. There's no test-facing cleanup() to call in this case
    // since we never got far enough to return one.
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw err;
  }
}

module.exports = { createTestDb, clearDbModuleCache };
