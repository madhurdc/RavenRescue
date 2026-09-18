/**
 * Injects a fake module into Node's require.cache, so that any later
 * `require(...)` resolving to `absolutePath` gets `exportsObj` instead of
 * loading the real file.
 *
 * This is how the unit tests isolate files like `ingestPacket.js` from
 * their real dependencies (the SQLite-backed models, config) without
 * needing a mocking library — Node's own module cache does the work.
 * Must be called BEFORE anything requires the real module for the first
 * time in that process.
 *
 * Usage:
 *   const { mockModule } = require('../helpers/mockModule');
 *   mockModule(path.join(__dirname, '../../src/db/models/index.js'), { nodes: fakeNodes });
 *   const { ingestPacket } = require('../../src/ingestion/ingestPacket');
 */
function mockModule(absolutePath, exportsObj) {
  const resolved = require.resolve(absolutePath);
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports: exportsObj,
  };
  return resolved;
}

/** Removes a module from require.cache so a fresh require() reloads the real file. */
function unmockModule(absolutePath) {
  const resolved = require.resolve(absolutePath);
  delete require.cache[resolved];
}

module.exports = { mockModule, unmockModule };
