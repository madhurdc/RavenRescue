const express = require('express');
const { analytics } = require('../db/models');

const router = express.Router();

/** GET /api/analytics/summary — active/critical/resolved totals, node counts */
router.get('/summary', (req, res) => {
  res.json(analytics.getSummary());
});

/** GET /api/analytics/distribution — counts by type/priority/status/verification */
router.get('/distribution', (req, res) => {
  res.json(analytics.getDistribution());
});

/** GET /api/analytics/response-times — reported→ack→resolved duration stats */
router.get('/response-times', (req, res) => {
  res.json(analytics.getResponseTimeStats());
});

/** GET /api/analytics/delivery — packet delivery success rate, latency, duplicates */
router.get('/delivery', (req, res) => {
  res.json(analytics.getDeliveryStats());
});

/** GET /api/analytics/hotspots?limit=10 — locations generating the most reports */
router.get('/hotspots', (req, res) => {
  const limit = Number(req.query.limit) || 10;
  res.json(analytics.getHotspots(limit));
});

/** GET /api/analytics/trend?bucket=hour|day&sinceHours=24 — volume over time */
router.get('/trend', (req, res) => {
  const bucket = req.query.bucket === 'day' ? 'day' : 'hour';
  const sinceHours = req.query.sinceHours ? Number(req.query.sinceHours) : null;
  res.json(analytics.getTrend(bucket, sinceHours));
});

/** GET /api/analytics/peak-hours — report volume by hour-of-day, 0-23 */
router.get('/peak-hours', (req, res) => {
  res.json(analytics.getPeakHours());
});

/** GET /api/analytics/nodes — per-node reliability (reports originated, duplicates) */
router.get('/nodes', (req, res) => {
  res.json(analytics.getNodeReliability());
});

/** GET /api/analytics/flags — frequency of elderly/disability and rescue flags */
router.get('/flags', (req, res) => {
  res.json(analytics.getFlagStats());
});

module.exports = router;
