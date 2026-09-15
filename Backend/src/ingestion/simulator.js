const { ingestPacket } = require('./ingestPacket');
const config = require('../config');

const { db } = require('../db');

const SIMULATED_NODES = ['NODE_A1', 'NODE_A2', 'NODE_A3'];
const TYPES = ['MEDICAL', 'FIRE', 'TRAPPED', 'FOOD', 'WATER', 'SHELTER', 'OTHER'];
const PRIORITIES = ['CRITICAL', 'MEDIUM', 'LOW'];
const LOCATIONS = ['BUILDING_A', 'BUILDING_B', 'HOSTEL_C', 'LIBRARY', 'CAFETERIA'];

function getInitialCounter() {
  try {
    const row = db
      .prepare("SELECT message_id FROM emergency_reports WHERE message_id LIKE 'SIM-%' ORDER BY report_id DESC LIMIT 1")
      .get();
    if (row && row.message_id) {
      const match = row.message_id.match(/SIM-(\d+)/);
      if (match) return parseInt(match[1], 10);
    }
  } catch (err) {
    // fallback if table is missing or empty
  }
  return 1000;
}

let counter = getInitialCounter();
let lastPacket = null;

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Builds one fake-but-valid packet shaped exactly like PRD Section 10. */
function buildRandomPacket() {
  counter += 1;
  return {
    messageId: `SIM-${counter}`,
    sourceNode: randomFrom(SIMULATED_NODES),
    type: randomFrom(TYPES),
    priority: randomFrom(PRIORITIES),
    peopleCount: Math.floor(Math.random() * 15) + 1,
    location: randomFrom(LOCATIONS),
    hopCount: Math.floor(Math.random() * 3),
    elderlyOrDisability: Math.random() < 0.15,
    immediateRescue: Math.random() < 0.2,
    timestamp: new Date().toISOString(),
  };
}

function tick() {
  // Occasionally re-send the previous packet so duplicate detection has
  // something real to reject, just like a gateway receiving the same
  // message via two relay paths would.
  const shouldRepeat = lastPacket && Math.random() < 0.15;
  const packet = shouldRepeat ? lastPacket : buildRandomPacket();

  const result = ingestPacket(packet);
  lastPacket = packet;

  console.log(
    `[simulator] ${result.status} — ${packet.messageId} (${packet.priority} ${packet.type} @ ${packet.location})`
  );
}

function startSimulator() {
  console.log(`[simulator] Starting packet simulator (every ${config.ingestion.simulatorIntervalMs}ms)`);
  tick();
  return setInterval(tick, config.ingestion.simulatorIntervalMs);
}

module.exports = { startSimulator, buildRandomPacket };
