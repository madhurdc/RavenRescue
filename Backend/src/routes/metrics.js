const express = require('express');
const { deliveryMetrics } = require('../db/models');

const router = express.Router();

/** GET /api/metrics/message/:messageId — metrics recorded for one message */
router.get('/message/:messageId', (req, res) => {
  res.json(deliveryMetrics.getMetricsForMessage(req.params.messageId));
});

/** GET /api/metrics?limit=200 — recent metrics feed, most recent first */
router.get('/', (req, res) => {
  const limit = Number(req.query.limit) || 200;
  res.json(deliveryMetrics.getAllMetrics(limit));
});

module.exports = router;
