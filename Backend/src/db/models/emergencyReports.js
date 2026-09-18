const { db } = require('../index');

function createReport(data) {
  const stmt = db.prepare(`
    INSERT INTO emergency_reports (
      message_id, emergency_type, priority, people_count, location,
      source_node, hop_count, elderly_or_disability, immediate_rescue,
      status, verification_status, expiry_time
    ) VALUES (
      @messageId, @emergencyType, @priority, @peopleCount, @location,
      @sourceNode, @hopCount, @elderlyOrDisability, @immediateRescue,
      @status, @verificationStatus, @expiryTime
    )
  `);

  const info = stmt.run({
    messageId: data.messageId,
    emergencyType: data.emergencyType,
    priority: data.priority,
    peopleCount: data.peopleCount ?? null,
    location: data.location ?? null,
    sourceNode: data.sourceNode ?? null,
    hopCount: data.hopCount ?? 0,
    elderlyOrDisability: data.elderlyOrDisability ? 1 : 0,
    immediateRescue: data.immediateRescue ? 1 : 0,
    status: data.status || 'RECEIVED',
    verificationStatus: data.verificationStatus || 'UNVERIFIED',
    expiryTime: data.expiryTime ?? null,
  });

  return getReportById(info.lastInsertRowid);
}

function getReportById(reportId) {
  return db.prepare('SELECT * FROM emergency_reports WHERE report_id = ?').get(reportId);
}

function getReportByMessageId(messageId) {
  return db.prepare('SELECT * FROM emergency_reports WHERE message_id = ?').get(messageId);
}

/**
 * Fetch reports with optional filters, always sorted with CRITICAL first
 * (PRD Section 12: "Critical reports appear above low-priority reports").
 */
function getAllReports(filters = {}) {
  let query = 'SELECT * FROM emergency_reports WHERE 1=1';
  const params = {};

  if (filters.status) {
    query += ' AND status = @status';
    params.status = filters.status;
  }
  if (filters.priority) {
    query += ' AND priority = @priority';
    params.priority = filters.priority;
  }
  if (filters.emergencyType) {
    query += ' AND emergency_type = @emergencyType';
    params.emergencyType = filters.emergencyType;
  }
  if (filters.verificationStatus) {
    query += ' AND verification_status = @verificationStatus';
    params.verificationStatus = filters.verificationStatus;
  }

  query += `
    ORDER BY
      CASE priority WHEN 'CRITICAL' THEN 0 WHEN 'MEDIUM' THEN 1 WHEN 'LOW' THEN 2 ELSE 3 END,
      received_at DESC
  `;

  if (filters.limit) {
    query += ' LIMIT @limit';
    params.limit = filters.limit;
    if (filters.offset) {
      query += ' OFFSET @offset';
      params.offset = filters.offset;
    }
  }

  return db.prepare(query).all(params);
}

/**
 * Moves a report through Reported -> Received -> Acknowledged -> Resolved,
 * stamping the relevant timestamp column as it goes (Workflow.md 6.1).
 */
function updateReportStatus(reportId, status) {
  const timestampColumn =
    status === 'ACKNOWLEDGED' ? 'acknowledged_at' : status === 'RESOLVED' ? 'resolved_at' : null;

  if (timestampColumn) {
    db.prepare(
      `UPDATE emergency_reports SET status = ?, ${timestampColumn} = CURRENT_TIMESTAMP WHERE report_id = ?`
    ).run(status, reportId);
  } else {
    db.prepare('UPDATE emergency_reports SET status = ? WHERE report_id = ?').run(status, reportId);
  }

  return getReportById(reportId);
}

/** Unverified -> Verified -> Assigned -> In Progress -> Resolved (Workflow.md 6.2) */
function updateVerificationStatus(reportId, verificationStatus) {
  db.prepare('UPDATE emergency_reports SET verification_status = ? WHERE report_id = ?').run(
    verificationStatus,
    reportId
  );
  return getReportById(reportId);
}

function assignReport(reportId, assignedTo) {
  db.prepare('UPDATE emergency_reports SET assigned_to = ? WHERE report_id = ?').run(assignedTo, reportId);
  return getReportById(reportId);
}

/**
 * Find a recent report with the same location and emergency type,
 * received within `withinMinutes` minutes and not yet resolved.
 * Used for content-based duplicate detection (PRD time-window merging).
 */
function findRecentByLocationAndType(location, emergencyType, withinMinutes = 5) {
  return db.prepare(`
    SELECT * FROM emergency_reports
    WHERE location = @location
      AND emergency_type = @emergencyType
      AND received_at > datetime('now', '-' || @minutes || ' minutes')
      AND status != 'RESOLVED'
    ORDER BY received_at DESC
    LIMIT 1
  `).get({ location, emergencyType, minutes: withinMinutes });
}

/**
 * Increment the people_count and duplicate_count on an existing report
 * when a content-duplicate is merged into it.
 */
function incrementPeopleCount(reportId, additionalCount) {
  db.prepare(`
    UPDATE emergency_reports
    SET people_count = people_count + @additionalCount,
        duplicate_count = duplicate_count + 1
    WHERE report_id = @reportId
  `).run({ reportId, additionalCount });
  return getReportById(reportId);
}

module.exports = {
  createReport,
  getReportById,
  getReportByMessageId,
  getAllReports,
  updateReportStatus,
  updateVerificationStatus,
  assignReport,
  findRecentByLocationAndType,
  incrementPeopleCount,
};
