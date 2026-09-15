const http = require('http');
const config = require('./config');
const { runMigrations } = require('./db');
const { startIngestion } = require('./ingestion');
const { startNodeHealthMonitor } = require('./services/nodeHealthMonitor');
const { startCloudSync } = require('./services/cloudSync');
const { attachWebSocketServer } = require('./websocket');
const app = require('./app');

runMigrations();
startIngestion();
startNodeHealthMonitor();
startCloudSync();

// Express and the WebSocket server share the same underlying HTTP server
// and port — the dashboard talks REST on http://host:port/api/... and
// real-time updates on ws://host:port/ws.
const server = http.createServer(app);
attachWebSocketServer(server);

server.listen(config.port, () => {
  console.log(`Emergency backend listening on port ${config.port}`);
  console.log(`Environment: ${config.nodeEnv}`);
  console.log(`Database file: ${config.dbPath}`);
  console.log(`Ingestion mode: ${config.ingestion.mode}`);
  console.log(`WebSocket endpoint: ws://localhost:${config.port}/ws`);
});
