require('dotenv').config();
const path = require('path');

module.exports = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: process.env.DB_PATH
    ? path.resolve(process.cwd(), process.env.DB_PATH)
    : path.join(__dirname, '..', '..', 'data', 'emergency.db'),

  ingestion: {
    // 'simulator' generates fake packets in-process; 'serial' reads from a
    // real ESP32 gateway over USB; 'disabled' starts neither (used by tests
    // that want full manual control via POST /api/ingest).
    mode: (process.env.INGESTION_MODE || 'simulator').toLowerCase(),
    simulatorIntervalMs: Number(process.env.SIMULATOR_INTERVAL_MS) || 4000,
    serialPortPath: process.env.SERIAL_PORT_PATH || '/dev/ttyUSB0',
    serialBaudRate: Number(process.env.SERIAL_BAUD_RATE) || 115200,
    // How long a report is considered fresh before it's flagged as expired
    // (PRD Section 11 — "expiry time"), used when a packet doesn't supply one.
    expiryTtlMs: Number(process.env.EXPIRY_TTL_MS) || 5 * 60 * 1000,
    // Node ID for the physical gateway this backend is wired to.
    gatewayNodeId: process.env.GATEWAY_NODE_ID || 'GATEWAY_C',
  },

  nodeHealth: {
    // How often to sweep for nodes that have gone quiet.
    checkIntervalMs: Number(process.env.NODE_HEALTH_CHECK_INTERVAL_MS) || 10000,
    // How long a node can be silent before it's flipped to OFFLINE.
    offlineThresholdMs: Number(process.env.NODE_OFFLINE_THRESHOLD_MS) || 20000,
  },

  cloudSync: {
    enabled: (process.env.CLOUD_SYNC_ENABLED ?? 'true').toLowerCase() !== 'false',
    intervalMs: Number(process.env.CLOUD_SYNC_INTERVAL_MS) || 30000,
    apiUrl: process.env.CLOUD_SYNC_API_URL || 'http://localhost:5000',
    apiKey: process.env.CLOUD_SYNC_API_KEY || '',
    batchSize: Number(process.env.CLOUD_SYNC_BATCH_SIZE) || 50,
  },
};
