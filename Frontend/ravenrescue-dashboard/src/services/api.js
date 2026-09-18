const API_BASE_URL = 'http://localhost:4000/api';

/**
 * Fetch summary analytics from backend GET /api/analytics/summary
 * Returns: { totalReports, totalActive, totalCriticalActive, totalResolved, peopleAffectedActive, totalNodes, onlineNodes }
 */
export async function fetchAnalyticsSummary() {
  try {
    const res = await fetch(`${API_BASE_URL}/analytics/summary`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.warn('[api] Failed to fetch analytics summary:', err.message);
    return null;
  }
}

/**
 * Fetch delivery metrics from backend GET /api/analytics/delivery
 * Returns: { totalMetrics, delivered, failed, pending, avgLatencyMs, avgHopCount, totalDuplicates, deliverySuccessRate }
 */
export async function fetchDeliveryStats() {
  try {
    const res = await fetch(`${API_BASE_URL}/analytics/delivery`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.warn('[api] Failed to fetch delivery stats:', err.message);
    return null;
  }
}

/**
 * Fetch latest emergency reports from backend GET /api/reports?limit=50
 */
export async function fetchReports(limit = 50) {
  try {
    const res = await fetch(`${API_BASE_URL}/reports?limit=${limit}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    return data.reports || [];
  } catch (err) {
    console.warn('[api] Failed to fetch reports:', err.message);
    return [];
  }
}

/**
 * Fetch node information from backend GET /api/nodes
 */
export async function fetchNodes() {
  try {
    const res = await fetch(`${API_BASE_URL}/nodes`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    return data.nodes || data || [];
  } catch (err) {
    console.warn('[api] Failed to fetch nodes:', err.message);
    return [];
  }
}

/**
 * Update emergency report status via PATCH /api/reports/:id/status
 * Statuses: 'REPORTED', 'RECEIVED', 'ACKNOWLEDGED', 'RESOLVED'
 */
export async function updateReportStatus(reportId, status) {
  try {
    const res = await fetch(`${API_BASE_URL}/reports/${reportId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: String(status).toUpperCase() }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error('[api] Failed to update report status:', err.message);
    return null;
  }
}

/**
 * Update report verification status via PATCH /api/reports/:id/verification
 * Verifications: 'UNVERIFIED', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'
 */
export async function updateReportVerification(reportId, verificationStatus) {
  try {
    const res = await fetch(`${API_BASE_URL}/reports/${reportId}/verification`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verificationStatus: String(verificationStatus).toUpperCase() }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.error('[api] Failed to update verification status:', err.message);
    return null;
  }
}

/**
 * Fetch distribution stats GET /api/analytics/distribution
 * Returns: { byType, byPriority, byStatus, byVerificationStatus }
 */
export async function fetchDistribution() {
  try {
    const res = await fetch(`${API_BASE_URL}/analytics/distribution`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.warn('[api] Failed to fetch distribution stats:', err.message);
    return null;
  }
}

/**
 * Fetch report trend GET /api/analytics/trend
 */
export async function fetchTrend(bucket = 'hour', sinceHours = 24) {
  try {
    const res = await fetch(`${API_BASE_URL}/analytics/trend?bucket=${bucket}&sinceHours=${sinceHours}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.warn('[api] Failed to fetch trend stats:', err.message);
    return [];
  }
}
