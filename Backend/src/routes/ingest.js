const express = require('express');
const { ingestPacket } = require('../ingestion/ingestPacket');

const router = express.Router();

/**
 * POST /api/ingest
 * Accepts a packet in the same shape the gateway sends (PRD Section 10).
 * Goes through the exact same pipeline as the simulator and the real
 * serial listener. Useful for manual testing, and for a coordinator
 * logging an emergency that came in by phone rather than through the mesh.
 */
router.post('/', (req, res) => {
  const result = ingestPacket(req.body);

  if (result.status === 'INVALID') {
    return res.status(400).json(result);
  }

  res.status(result.status === 'CREATED' ? 201 : 200).json(result);
});

module.exports = router;
