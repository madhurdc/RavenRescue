const { WebSocketServer, WebSocket } = require('ws');
const eventBus = require('../utils/eventBus');
const { emergencyReports, nodes } = require('../db/models');

const HEARTBEAT_INTERVAL_MS = 30000;

/**
 * Attaches a WebSocket server to the same HTTP server Express is using
 * (so it shares one port), and bridges every relevant eventBus event out
 * to connected dashboard clients as JSON: { type, data, timestamp }.
 */
function attachWebSocketServer(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  function broadcast(type, data) {
    const payload = JSON.stringify({ type, data, timestamp: new Date().toISOString() });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  wss.on('connection', (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => {
      socket.isAlive = true;
    });

    console.log(`[websocket] Client connected (${wss.clients.size} total)`);

    // Send a snapshot immediately so the dashboard has something to render
    // without waiting for the next event or making a separate REST call.
    socket.send(
      JSON.stringify({
        type: 'INIT',
        data: {
          reports: emergencyReports.getAllReports({ limit: 50 }),
          nodes: nodes.getAllNodes(),
        },
        timestamp: new Date().toISOString(),
      })
    );

    socket.on('close', () => {
      console.log(`[websocket] Client disconnected (${wss.clients.size} total)`);
    });

    socket.on('error', (err) => {
      console.error('[websocket] Client error:', err.message);
    });
  });

  // Drop connections that stopped responding (sleeping laptop, dropped
  // Wi-Fi, etc.) instead of leaving zombie sockets in wss.clients forever.
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (socket.isAlive === false) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);

  wss.on('close', () => clearInterval(heartbeat));

  // Bridge the internal event bus straight out to every connected client.
  eventBus.on('report:new', (report) => broadcast('report:new', report));
  eventBus.on('report:updated', (report) => broadcast('report:updated', report));
  eventBus.on('node:updated', (node) => broadcast('node:updated', node));
  eventBus.on('packet:duplicate', (info) => broadcast('packet:duplicate', info));
  eventBus.on('packet:invalid', (info) => broadcast('packet:invalid', info));

  console.log('[websocket] WebSocket server attached at /ws');

  return wss;
}

module.exports = { attachWebSocketServer };
