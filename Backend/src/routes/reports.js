const express = require('express');
const { emergencyReports, messageLogs, deliveryMetrics, syncQueue } = require('../db/models');
const eventBus = require('../utils/eventBus');
const { parseId } = require('../utils/parseId');

const router = express.Router();

const VALID_STATUSES = ['REPORTED', 'RECEIVED', 'ACKNOWLEDGED', 'RESOLVED'];
const VALID_VERIFICATION_STATUSES = ['UNVERIFIED', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'];

/**
 * GET /api/reports
 * Query params: status, priority, emergencyType, verificationStatus, limit, offset
 * Always returned CRITICAL-first (see the model layer).
 */
router.get('/', (req, res) => {
  const { status, priority, emergencyType, verificationStatus, limit, offset } = req.query;

  const reports = emergencyReports.getAllReports({
    status,
    priority,
    emergencyType,
    verificationStatus,
    limit: limit ? Number(limit) : undefined,
    offset: offset ? Number(offset) : undefined,
  });

  res.json({ count: reports.length, reports });
});

/** GET /api/reports/by-message/:messageId */
router.get('/by-message/:messageId', (req, res) => {
  const report = emergencyReports.getReportByMessageId(req.params.messageId);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  res.json(report);
});

/** GET /api/reports/:id */
router.get('/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid report id' });

  const report = emergencyReports.getReportById(id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  res.json(report);
});

/**
 * GET /api/reports/:id/journey
 * Full packet journey for this report: the report itself, its message log
 * trail, and its delivery metrics (PRD/Workflow "packet journey tracker").
 */
router.get('/:id/journey', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid report id' });

  const report = emergencyReports.getReportById(id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  res.json({
    report,
    logs: messageLogs.getLogsForMessage(report.message_id),
    metrics: deliveryMetrics.getMetricsForMessage(report.message_id),
  });
});

/** PATCH /api/reports/:id/status  { status } — Reported/Received/Acknowledged/Resolved */
router.patch('/:id/status', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid report id' });

  const { status } = req.body;
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
  }

  const existing = emergencyReports.getReportById(id);
  if (!existing) return res.status(404).json({ error: 'Report not found' });

  const updated = emergencyReports.updateReportStatus(id, status);
  syncQueue.enqueue({ tableName: 'emergency_reports', recordId: id, operation: 'UPDATE', payload: updated });
  eventBus.emit('report:updated', updated);

  res.json(updated);
});

/** PATCH /api/reports/:id/verification  { verificationStatus } */
router.patch('/:id/verification', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid report id' });

  const { verificationStatus } = req.body;
  if (!VALID_VERIFICATION_STATUSES.includes(verificationStatus)) {
    return res
      .status(400)
      .json({ error: `verificationStatus must be one of: ${VALID_VERIFICATION_STATUSES.join(', ')}` });
  }

  const existing = emergencyReports.getReportById(id);
  if (!existing) return res.status(404).json({ error: 'Report not found' });

  const updated = emergencyReports.updateVerificationStatus(id, verificationStatus);
  syncQueue.enqueue({ tableName: 'emergency_reports', recordId: id, operation: 'UPDATE', payload: updated });
  eventBus.emit('report:updated', updated);

  res.json(updated);
});

/** PATCH /api/reports/:id/assign  { assignedTo } */
router.patch('/:id/assign', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid report id' });

  const { assignedTo } = req.body;
  if (!assignedTo || typeof assignedTo !== 'string') {
    return res.status(400).json({ error: 'assignedTo is required and must be a string' });
  }

  const existing = emergencyReports.getReportById(id);
  if (!existing) return res.status(404).json({ error: 'Report not found' });

  const updated = emergencyReports.assignReport(id, assignedTo);
  syncQueue.enqueue({ tableName: 'emergency_reports', recordId: id, operation: 'UPDATE', payload: updated });
  eventBus.emit('report:updated', updated);

  res.json(updated);
});

module.exports = router;
