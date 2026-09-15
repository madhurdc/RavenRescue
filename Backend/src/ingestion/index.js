const config = require('../config');
const { startSimulator } = require('./simulator');
const { startSerialListener } = require('./serialListener');

/**
 * Starts whichever packet source is configured via INGESTION_MODE.
 * Both real paths feed the exact same ingestPacket() pipeline, so this is
 * the only place that needs to change when real hardware is connected.
 *
 * 'disabled' starts neither - useful for tests that want full deterministic
 * control over what data exists, via POST /api/ingest, without a background
 * simulator racing them with random packets.
 */
function startIngestion() {
  if (config.ingestion.mode === 'disabled') {
    console.log('[ingestion] Disabled (INGESTION_MODE=disabled) - no automatic packet source running');
    return null;
  }
  if (config.ingestion.mode === 'serial') {
    return startSerialListener();
  }
  return startSimulator();
}

module.exports = { startIngestion };
