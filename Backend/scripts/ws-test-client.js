// Run with: npm run ws:test
// Connects to the backend's WebSocket endpoint and prints every message
// as it arrives — the INIT snapshot, then live report/node events.
const WebSocket = require('ws');

const url = process.env.WS_URL || 'ws://localhost:4000/ws';
console.log(`Connecting to ${url} ...`);

const socket = new WebSocket(url);

socket.on('open', () => {
  console.log('Connected. Waiting for messages...\n');
});

socket.on('message', (raw) => {
  const msg = JSON.parse(raw.toString());
  console.log(`--- [${msg.type}] @ ${msg.timestamp} ---`);
  console.log(JSON.stringify(msg.data, null, 2));
  console.log();
});

socket.on('close', () => {
  console.log('Connection closed.');
});

socket.on('error', (err) => {
  console.error('WebSocket error:', err.message);
});
