const express = require('express');
const { emergencyReports, messageLogs, deliveryMetrics, analytics } = require('../db/models');
const { toCsv } = require('../utils/csv');
const { generateIncidentSummaryPdf } = require('../export/incidentSummaryPdf');

const router = express.Router();

const REPORT_HEADERS = [
  'report_id',
  'message_id',
  'emergency_type',
  'priority',
  'people_count',
  'location',
  'source_node',
  'hop_count',
  'elderly_or_disability',
  'immediate_rescue',
  'status',
  'verification_status',
  'assigned_to',
  'expiry_time',
  'received_at',
  'acknowledged_at',
  'resolved_at',
];

const LOG_HEADERS = ['log_id', 'message_id', 'node_id', 'event_type', 'timestamp'];

const METRIC_HEADERS = [
  'metric_id',
  'message_id',
  'hop_count',
  'latency_ms',
  'duplicate_count',
  'delivery_status',
  'packet_size_raw',
  'packet_size_compressed',
  'recorded_at',
];

/** Sends a CSV response with a UTF-8 BOM (so Excel renders non-ASCII text correctly) and a download filename. */
function sendCsv(res, filename, rows, headers) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('\uFEFF' + toCsv(rows, headers));
}

/** GET /api/export/reports.csv?status=&priority=&emergencyType=&verificationStatus= */
router.get('/reports.csv', (req, res) => {
  const { status, priority, emergencyType, verificationStatus } = req.query;
  const reports = emergencyReports.getAllReports({ status, priority, emergencyType, verificationStatus });
  sendCsv(res, 'emergency-reports.csv', reports, REPORT_HEADERS);
});

/** GET /api/export/logs.csv?limit=1000 */
router.get('/logs.csv', (req, res) => {
  const limit = Number(req.query.limit) || 1000;
  const logs = messageLogs.getRecentLogs(limit);
  sendCsv(res, 'message-logs.csv', logs, LOG_HEADERS);
});

/** GET /api/export/metrics.csv?limit=1000 */
router.get('/metrics.csv', (req, res) => {
  const limit = Number(req.query.limit) || 1000;
  const metrics = deliveryMetrics.getAllMetrics(limit);
  sendCsv(res, 'delivery-metrics.csv', metrics, METRIC_HEADERS);
});

/**
 * GET /api/export/incident-summary.pdf
 * Pulls together every Module 5 analytics query plus the currently active
 * critical reports into one post-incident PDF (Workflow.md 5.5).
 */
router.get('/incident-summary.pdf', (req, res) => {
  const criticalReports = emergencyReports
    .getAllReports({ priority: 'CRITICAL' })
    .filter((r) => r.status !== 'RESOLVED');

  const data = {
    summary: analytics.getSummary(),
    distribution: analytics.getDistribution(),
    responseTimes: analytics.getResponseTimeStats(),
    delivery: analytics.getDeliveryStats(),
    nodeReliability: analytics.getNodeReliability(),
    flags: analytics.getFlagStats(),
    criticalReports,
  };

  generateIncidentSummaryPdf(res, data);
});

module.exports = router;
