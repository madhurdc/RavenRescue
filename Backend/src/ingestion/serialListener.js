// `serialport` is an optional dependency — it's only required when
// INGESTION_MODE=serial. This keeps `npm install` and simulator mode
// working even on machines without the native build tools serialport needs.
let SerialPort;
let ReadlineParser;
try {
  ({ SerialPort } = require('serialport'));
  ({ ReadlineParser } = require('@serialport/parser-readline'));
} catch (err) {
  // Left undefined on purpose — startSerialListener() checks for this below.
}

const { ingestPacket } = require('./ingestPacket');
const config = require('../config');

// ─── Compact → Full key translation (Approach B) ────────────
// The firmware uses short keys to minimize nRF24L01 chunk count
// (32-byte payloads). This map translates them to the full-length
// keys that packetSchema.js expects, so the rest of the backend
// needs zero changes.
const COMPACT_KEY_MAP = {
  id:   'messageId',
  src:  'sourceNode',
  // 'type' stays as 'type' — packetSchema.js already accepts it
  pri:  'priority',
  ppl:  'peopleCount',
  loc:  'location',
  eld:  'elderlyOrDisability',
  rsc:  'immediateRescue',
  hop:  'hopCount',
  ts:   'timestamp',
};

/**
 * Translates a packet from compact firmware keys to full-length
 * backend keys. Unknown keys are passed through unchanged.
 */
function translateCompactKeys(compact) {
  const full = {};
  for (const [key, value] of Object.entries(compact)) {
    const mappedKey = COMPACT_KEY_MAP[key] || key;
    full[mappedKey] = value;
  }
  return full;
}

/**
 * Strips the "SOS:" prefix that the Gateway Node prepends to every
 * packet line. Returns null if the line isn't an SOS packet (e.g.
 * debug output like "[GATEWAY] Ready..." — these are ignored).
 */
function stripSosPrefix(line) {
  const trimmed = line.trim();
  if (trimmed.startsWith('SOS:')) {
    return trimmed.slice(4);
  }
  // Not an SOS line — could be a debug/boot message from the gateway.
  return null;
}

/**
 * Mirrors Workflow.md's Gateway Software spec: read newline-delimited
 * packets from the gateway's USB serial connection, strip the SOS:
 * prefix, translate compact keys, and hand each one to the same
 * ingestPacket() pipeline the simulator uses.
 */
function startSerialListener() {
  if (!SerialPort) {
    throw new Error(
      "serialport is not installed. Run 'npm install serialport @serialport/parser-readline' " +
        'to use INGESTION_MODE=serial, or switch back to INGESTION_MODE=simulator.'
    );
  }

  const port = new SerialPort({
    path: config.ingestion.serialPortPath,
    baudRate: config.ingestion.serialBaudRate,
  });
  const parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));

  port.on('open', () => {
    console.log(
      `[serial] Listening on ${config.ingestion.serialPortPath} @ ${config.ingestion.serialBaudRate} baud`
    );
  });

  port.on('error', (err) => {
    console.error('[serial] Port error:', err.message);
  });

  parser.on('data', (line) => {
    const jsonStr = stripSosPrefix(line);
    if (jsonStr === null) {
      // Debug/boot message from the gateway — log it but don't process.
      // Filter out split lines that spam the terminal due to newline bugs in the payload.
      if (!line.includes('(total delivered:') && !line.includes('[GATEWAY]') && !line.includes('[nRF]')) {
        console.log(`[serial] (gateway) ${line.trim()}`);
      }
      return;
    }

    let packet;
    try {
      packet = JSON.parse(jsonStr);
    } catch (err) {
      console.error('[serial] Failed to parse SOS payload as JSON:', jsonStr);
      return;
    }

    // Translate compact firmware keys → full backend keys
    const translated = translateCompactKeys(packet);

    const result = ingestPacket(translated);
    console.log(`[serial] ${result.status} — ${translated.messageId ?? '(no messageId)'}`);
  });

  return port;
}

module.exports = { startSerialListener, translateCompactKeys, stripSosPrefix };
