const express = require('express');

const router = express.Router();

router.get('/', (req, res) => {
  res.json({
    endpoints: [
      'GET    /api/reports',
      'GET    /api/reports/:id',
      'GET    /api/reports/by-message/:messageId',
      'GET    /api/reports/:id/journey',
      'PATCH  /api/reports/:id/status',
      'PATCH  /api/reports/:id/verification',
      'PATCH  /api/reports/:id/assign',
      'GET    /api/nodes',
      'GET    /api/nodes/:nodeId',
      'PATCH  /api/nodes/:nodeId',
      'GET    /api/logs/message/:messageId',
      'GET    /api/logs/recent',
      'GET    /api/metrics',
      'GET    /api/metrics/message/:messageId',
      'POST   /api/ingest',
      'GET    /api/analytics/summary',
      'GET    /api/analytics/distribution',
      'GET    /api/analytics/response-times',
      'GET    /api/analytics/delivery',
      'GET    /api/analytics/hotspots',
      'GET    /api/analytics/trend',
      'GET    /api/analytics/peak-hours',
      'GET    /api/analytics/nodes',
      'GET    /api/analytics/flags',
      'GET    /api/export/reports.csv',
      'GET    /api/export/logs.csv',
      'GET    /api/export/metrics.csv',
      'GET    /api/export/incident-summary.pdf',
      'GET    /api/sync/status',
      'POST   /api/sync/trigger',
    ],
  });
});

router.use('/reports', require('./reports'));
router.use('/nodes', require('./nodes'));
router.use('/logs', require('./logs'));
router.use('/metrics', require('./metrics'));
router.use('/ingest', require('./ingest'));
router.use('/analytics', require('./analytics'));
router.use('/export', require('./export'));
router.use('/sync', require('./sync'));

module.exports = router;
