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

/**
 * Mirrors Workflow.md's Gateway Software spec: read newline-delimited JSON
 * packets from the gateway's USB serial connection, decode, and hand each
 * one to the same ingestPacket() pipeline the simulator uses.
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
    let packet;
    try {
      packet = JSON.parse(line);
    } catch (err) {
      console.error('[serial] Failed to parse line as JSON:', line);
      return;
    }

    const result = ingestPacket(packet);
    console.log(`[serial] ${result.status} — ${packet.messageId ?? '(no messageId)'}`);
  });

  return port;
}

module.exports = { startSerialListener };
