const express = require('express');
const { messageLogs } = require('../db/models');

const router = express.Router();

/** GET /api/logs/message/:messageId — full event trail for one message */
router.get('/message/:messageId', (req, res) => {
  res.json(messageLogs.getLogsForMessage(req.params.messageId));
});

/** GET /api/logs/recent?limit=100 — raw feed, most recent first */
router.get('/recent', (req, res) => {
  const limit = Number(req.query.limit) || 100;
  res.json(messageLogs.getRecentLogs(limit));
});

module.exports = router;
