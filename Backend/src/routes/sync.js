const express = require('express');
const { syncQueue } = require('../db/models');
const { pushPendingBatch, getSyncStatus } = require('../services/cloudSync');

const router = express.Router();

/** GET /api/sync/status — pending queue size + last sync attempt outcome */
router.get('/status', (req, res) => {
  const pending = syncQueue.getPending();
  res.json({
    pendingCount: pending.length,
    oldestPendingAt: pending.length > 0 ? pending[0].created_at : null,
    ...getSyncStatus(),
  });
});

/**
 * POST /api/sync/trigger — force an immediate push attempt instead of
 * waiting for the next interval. Useful for testing/demos.
 */
router.post('/trigger', async (req, res) => {
  try {
    const result = await pushPendingBatch();
    res.json({ status: 'OK', ...result });
  } catch (err) {
    res.status(502).json({ status: 'ERROR', error: err.message });
  }
});

module.exports = router;
