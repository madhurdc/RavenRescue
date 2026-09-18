(function () {
  'use strict';

  // API Base Config
  const HOST = window.location.host;
  const PROTOCOL = window.location.protocol;
  const WS_PROTOCOL = PROTOCOL === 'https:' ? 'wss:' : 'ws:';
  const API_BASE = `${PROTOCOL}//${HOST}/api`;
  const WS_URL = `${WS_PROTOCOL}//${HOST}/ws`;

  // State Management (Always Arrays/Objects)
  let reportsState = [];
  let summaryState = {};
  let deliveryState = {};
  let nodesState = [];

  // DOM Elements
  const wsStatus = document.getElementById('ws-status');
  const wsText = document.getElementById('ws-text');
  
  // KPI Elements
  const kpiTotal = document.getElementById('kpi-total');
  const kpiActive = document.getElementById('kpi-active');
  const kpiCritical = document.getElementById('kpi-critical');
  const kpiResolved = document.getElementById('kpi-resolved');
  const kpiPeople = document.getElementById('kpi-people');
  const kpiNodes = document.getElementById('kpi-nodes');
  const kpiDelivery = document.getElementById('kpi-delivery');
  const kpiLatency = document.getElementById('kpi-latency');

  // Table Element
  const tableBody = document.getElementById('feed-body');

  // Friendly location mapping
  const LOCATION_MAP = {
    'BUILDING_A': 'Building A',
    'BUILDING_B': 'Building B',
    'HOSTEL_C': 'Hostel C',
    'LIBRARY': 'Library',
    'CAFETERIA': 'Cafeteria'
  };

  function formatLocation(loc) {
    if (!loc) return 'Unknown';
    return LOCATION_MAP[String(loc).toUpperCase()] || loc;
  }

  // Safely extract reports array from REST / WS responses ({ count, reports } or [...])
  function extractReportsArray(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.reports)) return raw.reports;
    return [];
  }

  // Safely extract nodes array from REST / WS responses ({ count, nodes } or [...])
  function extractNodesArray(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.nodes)) return raw.nodes;
    return [];
  }

  // Safe date parser handling SQLite "YYYY-MM-DD HH:MM:SS" space separator
  function parseDateString(str) {
    if (!str) return new Date();
    const isoStr = String(str).replace(' ', 'T');
    const d = new Date(isoStr);
    return isNaN(d.getTime()) ? new Date() : d;
  }

  // Initialize REST data on load
  async function fetchInitialData() {
    try {
      const [sumRes, delivRes, repRes, nodesRes] = await Promise.all([
        fetch(`${API_BASE}/analytics/summary`),
        fetch(`${API_BASE}/analytics/delivery`),
        fetch(`${API_BASE}/reports?limit=50`),
        fetch(`${API_BASE}/nodes`)
      ]);

      if (sumRes.ok) summaryState = await sumRes.json();
      if (delivRes.ok) deliveryState = await delivRes.json();
      if (nodesRes.ok) {
        const rawNodes = await nodesRes.json();
        nodesState = extractNodesArray(rawNodes);
      }
      if (repRes.ok) {
        const rawReports = await repRes.json();
        reportsState = extractReportsArray(rawReports);
      }

      console.log(`[dashboard] Initial REST load complete: ${reportsState.length} reports, ${nodesState.length} nodes.`);
      updateKPIs();
      renderFeedTable();
      renderAllCharts();
    } catch (err) {
      console.warn('[dashboard] Initial REST fetch error:', err);
    }
  }

  // Calculate online nodes accurately
  function getOnlineNodeCounts() {
    if (Array.isArray(nodesState) && nodesState.length > 0) {
      const online = nodesState.filter(n => n.status === 'ONLINE').length;
      return { online, total: nodesState.length };
    }
    return {
      online: summaryState.onlineNodes ?? 0,
      total: summaryState.totalNodes ?? 0
    };
  }

  // Update Summary KPI Cards
  function updateKPIs() {
    if (!summaryState) return;

    if (kpiTotal) kpiTotal.textContent = summaryState.totalReports ?? 0;
    if (kpiActive) kpiActive.textContent = summaryState.totalActive ?? 0;
    if (kpiCritical) kpiCritical.textContent = summaryState.totalCriticalActive ?? 0;
    if (kpiResolved) kpiResolved.textContent = summaryState.totalResolved ?? 0;
    if (kpiPeople) kpiPeople.textContent = summaryState.peopleAffectedActive ?? 0;

    const nodeCounts = getOnlineNodeCounts();
    if (kpiNodes) kpiNodes.textContent = `${nodeCounts.online} / ${nodeCounts.total}`;

    // Network metrics
    if (kpiDelivery) {
      const rate = deliveryState.deliverySuccessRate;
      kpiDelivery.textContent = rate != null ? `${rate.toFixed(1)}%` : '100%';
    }
    if (kpiLatency) {
      const lat = deliveryState.avgLatencyMs;
      kpiLatency.textContent = lat != null ? `${Math.round(lat)} ms` : '< 50 ms';
    }
  }

  // Render Emergency Feed Table
  function renderFeedTable() {
    if (!tableBody) return;
    tableBody.innerHTML = '';

    const list = Array.isArray(reportsState) ? reportsState : [];
    list.slice(0, 50).forEach(report => {
      const tr = createReportRow(report);
      tableBody.appendChild(tr);
    });
  }

  function createReportRow(report, isNew = false) {
    const tr = document.createElement('tr');
    tr.id = `report-row-${report.report_id || report.message_id}`;
    if (isNew) tr.classList.add('new-row');

    const prio = String(report.priority || 'LOW').toUpperCase();
    const status = String(report.status || 'RECEIVED').toUpperCase();
    const verif = String(report.verification_status || 'UNVERIFIED').toUpperCase();
    const timeStr = parseDateString(report.received_at).toLocaleTimeString();

    // Action button based on current lifecycle status
    let actionBtn = '';
    if (status === 'RECEIVED' || status === 'REPORTED') {
      actionBtn = `<button class="btn-action btn-ack" onclick="window.updateStatus(${report.report_id}, 'ACKNOWLEDGED')">Ack</button>`;
    } else if (status === 'ACKNOWLEDGED') {
      actionBtn = `<button class="btn-action btn-resolve" onclick="window.updateStatus(${report.report_id}, 'RESOLVED')">Resolve</button>`;
    } else {
      actionBtn = `<span class="status-badge-sm status-RESOLVED">✔ Resolved</span>`;
    }

    // Verification Status Dropdown
    const verifSelect = `
      <select class="select-verif" onchange="window.updateVerification(${report.report_id}, this.value)">
        <option value="UNVERIFIED" ${verif === 'UNVERIFIED' ? 'selected' : ''}>Unverified</option>
        <option value="VERIFIED" ${verif === 'VERIFIED' ? 'selected' : ''}>Verified</option>
        <option value="ASSIGNED" ${verif === 'ASSIGNED' ? 'selected' : ''}>Assigned</option>
        <option value="IN_PROGRESS" ${verif === 'IN_PROGRESS' ? 'selected' : ''}>In Progress</option>
        <option value="RESOLVED" ${verif === 'RESOLVED' ? 'selected' : ''}>Resolved</option>
      </select>
    `;

    tr.innerHTML = `
      <td><strong>${escapeHtml(report.message_id || 'N/A')}</strong></td>
      <td>${escapeHtml(report.emergency_type || 'UNKNOWN')}</td>
      <td><span class="priority-badge priority-${prio}">${prio}</span></td>
      <td>${escapeHtml(formatLocation(report.location))}</td>
      <td><strong>${report.people_count ?? 1}</strong></td>
      <td><span class="status-badge-sm status-${status}">${status}</span></td>
      <td>${verifSelect}</td>
      <td>${actionBtn}</td>
      <td style="color:#9ca3af; font-size:10px;">${timeStr}</td>
    `;
    return tr;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[m]);
  }

  // Interactive Status Transition Handler (PATCH /api/reports/:id/status)
  window.updateStatus = async function (reportId, newStatus) {
    try {
      const res = await fetch(`${API_BASE}/reports/${reportId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        const updated = await res.json();
        console.log(`[dashboard] Status updated via REST: ${updated.message_id} -> ${newStatus}`);
        handleUpdatedReport(updated);
      }
    } catch (err) {
      console.error('[dashboard] Error updating status:', err);
    }
  };

  // Interactive Verification Handler (PATCH /api/reports/:id/verification)
  window.updateVerification = async function (reportId, newVerification) {
    try {
      const res = await fetch(`${API_BASE}/reports/${reportId}/verification`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationStatus: newVerification })
      });
      if (res.ok) {
        const updated = await res.json();
        console.log(`[dashboard] Verification updated: ${updated.message_id} -> ${newVerification}`);
        handleUpdatedReport(updated);
      }
    } catch (err) {
      console.error('[dashboard] Error updating verification:', err);
    }
  };

  // Handle incoming new report from WebSocket
  function handleNewReport(report) {
    if (!report || !report.message_id) return;
    console.log(`[dashboard] report:new received -> ${report.message_id} (${report.priority} ${report.emergency_type})`);

    if (!Array.isArray(reportsState)) reportsState = [];

    // Avoid adding duplicates if message_id is already present
    const exists = reportsState.some(r => r.message_id === report.message_id);
    if (!exists) {
      reportsState.unshift(report);
    }

    // Update summary counters live
    summaryState.totalReports = (summaryState.totalReports || 0) + (exists ? 0 : 1);
    if (report.status !== 'RESOLVED') {
      summaryState.totalActive = (summaryState.totalActive || 0) + (exists ? 0 : 1);
      summaryState.peopleAffectedActive = (summaryState.peopleAffectedActive || 0) + (exists ? 0 : (report.people_count || 1));
      if (report.priority === 'CRITICAL') {
        summaryState.totalCriticalActive = (summaryState.totalCriticalActive || 0) + (exists ? 0 : 1);
      }
    } else {
      summaryState.totalResolved = (summaryState.totalResolved || 0) + (exists ? 0 : 1);
    }

    updateKPIs();

    // Prepend row to feed table with highlight animation
    if (tableBody && !exists) {
      const newTr = createReportRow(report, true);
      tableBody.insertBefore(newTr, tableBody.firstChild);
      if (tableBody.children.length > 50) {
        tableBody.removeChild(tableBody.lastChild);
      }
    }

    renderAllCharts();
  }

  // Handle updated report from REST or WebSocket report:updated
  function handleUpdatedReport(updated) {
    if (!updated || (!updated.message_id && !updated.report_id)) return;
    if (!Array.isArray(reportsState)) reportsState = [];

    const idx = reportsState.findIndex(r => 
      (updated.report_id && r.report_id === updated.report_id) || 
      (updated.message_id && r.message_id === updated.message_id)
    );

    let oldReport = null;
    if (idx !== -1) {
      oldReport = { ...reportsState[idx] };
      reportsState[idx] = { ...reportsState[idx], ...updated };
    } else {
      reportsState.unshift(updated);
    }

    const reportToUse = idx !== -1 ? reportsState[idx] : updated;

    if (oldReport) {
      const oldStatus = String(oldReport.status || 'RECEIVED').toUpperCase();
      const newStatus = String(reportToUse.status || 'RECEIVED').toUpperCase();
      const oldPrio = String(oldReport.priority || 'LOW').toUpperCase();
      const newPrio = String(reportToUse.priority || 'LOW').toUpperCase();
      const oldPeople = Number(oldReport.people_count) || 1;
      const newPeople = Number(reportToUse.people_count) || 1;

      // Status transition: Non-RESOLVED -> RESOLVED
      if (oldStatus !== 'RESOLVED' && newStatus === 'RESOLVED') {
        summaryState.totalResolved = (summaryState.totalResolved || 0) + 1;
        summaryState.totalActive = Math.max(0, (summaryState.totalActive || 0) - 1);
        summaryState.peopleAffectedActive = Math.max(0, (summaryState.peopleAffectedActive || 0) - oldPeople);
        if (oldPrio === 'CRITICAL') {
          summaryState.totalCriticalActive = Math.max(0, (summaryState.totalCriticalActive || 0) - 1);
        }
      }
      // Status transition: RESOLVED -> Non-RESOLVED
      else if (oldStatus === 'RESOLVED' && newStatus !== 'RESOLVED') {
        summaryState.totalResolved = Math.max(0, (summaryState.totalResolved || 0) - 1);
        summaryState.totalActive = (summaryState.totalActive || 0) + 1;
        summaryState.peopleAffectedActive = (summaryState.peopleAffectedActive || 0) + newPeople;
        if (newPrio === 'CRITICAL') {
          summaryState.totalCriticalActive = (summaryState.totalCriticalActive || 0) + 1;
        }
      }
      // Non-RESOLVED -> Non-RESOLVED (e.g. RECEIVED -> ACKNOWLEDGED)
      else if (newStatus !== 'RESOLVED') {
        if (oldPrio !== 'CRITICAL' && newPrio === 'CRITICAL') {
          summaryState.totalCriticalActive = (summaryState.totalCriticalActive || 0) + 1;
        } else if (oldPrio === 'CRITICAL' && newPrio !== 'CRITICAL') {
          summaryState.totalCriticalActive = Math.max(0, (summaryState.totalCriticalActive || 0) - 1);
        }

        if (oldPeople !== newPeople) {
          summaryState.peopleAffectedActive = Math.max(0, (summaryState.peopleAffectedActive || 0) + (newPeople - oldPeople));
        }
      }
    }

    updateKPIs();
    renderFeedTable();
    renderAllCharts();
  }

  // Handle node health update from WebSocket node:updated
  function handleNodeUpdated(node) {
    if (!node || !node.node_id) return;
    console.log(`[dashboard] node:updated -> ${node.node_id} (${node.status})`);

    if (!Array.isArray(nodesState)) nodesState = [];
    const idx = nodesState.findIndex(n => n.node_id === node.node_id);
    if (idx !== -1) {
      nodesState[idx] = node;
    } else {
      nodesState.push(node);
    }

    updateKPIs();
  }

  // Native HTML/Canvas Offline Charting Engine
  function renderAllCharts() {
    renderTypeChart();
    renderPriorityChart();
    renderHotspotsChart();
    renderRecentTrendChart();
  }

  // 1. Emergency Type Breakdown (7 Types: FIRE, TRAPPED, OTHER, WATER, FOOD, MEDICAL, SHELTER)
  function renderTypeChart() {
    const canvas = document.getElementById('chart-types');
    if (!canvas) return;

    const ALL_TYPES = ['FIRE', 'TRAPPED', 'OTHER', 'WATER', 'FOOD', 'MEDICAL', 'SHELTER'];
    const typeCounts = {};
    ALL_TYPES.forEach(t => typeCounts[t] = 0);

    const list = Array.isArray(reportsState) ? reportsState : [];
    list.forEach(r => {
      const t = String(r.emergency_type || 'OTHER').toUpperCase();
      if (typeCounts[t] !== undefined) typeCounts[t]++;
      else typeCounts[t] = 1;
    });

    const typeColors = {
      FIRE: '#ef4444', TRAPPED: '#f59e0b', OTHER: '#8b5cf6',
      WATER: '#3b82f6', FOOD: '#10b981', MEDICAL: '#ec4899', SHELTER: '#06b6d4'
    };

    drawVerticalBarChart(canvas, Object.keys(typeCounts), Object.values(typeCounts), 
                         Object.keys(typeCounts).map(k => typeColors[k] || '#8b5cf6'), true);
  }

  // 2. Priority Level Breakdown (CRITICAL, MEDIUM, LOW)
  function renderPriorityChart() {
    const canvas = document.getElementById('chart-priority');
    if (!canvas) return;

    const prioCounts = { CRITICAL: 0, MEDIUM: 0, LOW: 0 };
    const list = Array.isArray(reportsState) ? reportsState : [];
    list.forEach(r => {
      const p = String(r.priority || 'LOW').toUpperCase();
      if (prioCounts[p] !== undefined) prioCounts[p]++;
    });

    drawVerticalBarChart(canvas, Object.keys(prioCounts), Object.values(prioCounts), ['#ef4444', '#f59e0b', '#3b82f6'], false);
  }

  // 3. Incident Location Hotspots (Horizontal Bar Chart for 100% Label Readability)
  function renderHotspotsChart() {
    const canvas = document.getElementById('chart-hotspots');
    if (!canvas) return;

    const locCounts = {};
    const list = Array.isArray(reportsState) ? reportsState : [];
    list.forEach(r => {
      const l = formatLocation(r.location);
      locCounts[l] = (locCounts[l] || 0) + 1;
    });

    const sortedLocs = Object.entries(locCounts).sort((a,b) => b[1] - a[1]).slice(0, 5);
    drawHorizontalBarChart(canvas, sortedLocs.map(x=>x[0]), sortedLocs.map(x=>x[1]), '#ec4899');
  }

  // 4. Recent Incident Volume (5-Minute Buckets using real received_at timestamps)
  function renderRecentTrendChart() {
    const canvas = document.getElementById('chart-hours');
    if (!canvas) return;

    const list = Array.isArray(reportsState) ? reportsState : [];
    const bucketCounts = {};
    const now = new Date();
    
    // Create 8 5-minute time bucket labels for recent activity
    const buckets = [];
    for (let i = 7; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 5 * 60 * 1000);
      const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(Math.floor(d.getMinutes() / 5) * 5).padStart(2, '0')}`;
      if (!buckets.includes(timeStr)) {
        buckets.push(timeStr);
        bucketCounts[timeStr] = 0;
      }
    }

    list.forEach(r => {
      if (r.received_at) {
        const d = parseDateString(r.received_at);
        const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(Math.floor(d.getMinutes() / 5) * 5).padStart(2, '0')}`;
        if (bucketCounts[timeStr] !== undefined) {
          bucketCounts[timeStr]++;
        }
      }
    });

    const values = buckets.map(b => bucketCounts[b] || 0);
    drawLineChart(canvas, values, '#10b981', buckets);
  }

  // Canvas Vertical Bar Renderer (with optional angled X-labels for tight spaces)
  function drawVerticalBarChart(canvas, labels, values, colors, isAngled = false) {
    const container = canvas.parentElement;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const width = rect.width || 280;
    const height = rect.height || 130;

    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    if (labels.length === 0) {
      ctx.fillStyle = '#9ca3af';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Awaiting live data...', width / 2, height / 2);
      return;
    }

    const maxVal = Math.max(...values, 4);
    const paddingX = 16;
    const paddingY = isAngled ? 28 : 20;
    const chartWidth = width - paddingX * 2;
    const chartHeight = height - paddingY * 2;
    const barWidth = Math.max(8, chartWidth / labels.length - 6);

    labels.forEach((label, i) => {
      const val = values[i];
      const barHeight = (val / maxVal) * chartHeight;
      const x = paddingX + i * (barWidth + 6) + 3;
      const y = height - paddingY - barHeight;

      // Bar rectangle
      ctx.fillStyle = Array.isArray(colors) ? colors[i % colors.length] : colors;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, barWidth, barHeight, [3, 3, 0, 0]);
      else ctx.rect(x, y, barWidth, barHeight);
      ctx.fill();

      // Value label on top
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(val, x + barWidth / 2, Math.max(9, y - 3));

      // X Axis Label
      ctx.save();
      ctx.fillStyle = '#9ca3af';
      ctx.font = '8.5px sans-serif';

      if (isAngled) {
        ctx.translate(x + barWidth / 2, height - 12);
        ctx.rotate(-0.35); // Slight angle for clean 7-label spacing
        ctx.textAlign = 'right';
        ctx.fillText(label, 0, 0);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(label, x + barWidth / 2, height - 4);
      }
      ctx.restore();
    });
  }

  // Canvas Horizontal Bar Renderer for Hotspots (100% Readable Labels)
  function drawHorizontalBarChart(canvas, labels, values, color) {
    const container = canvas.parentElement;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const width = rect.width || 280;
    const height = rect.height || 130;

    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    if (labels.length === 0) {
      ctx.fillStyle = '#9ca3af';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Awaiting location data...', width / 2, height / 2);
      return;
    }

    const maxVal = Math.max(...values, 4);
    const paddingLeft = 65; // Extra room for location names
    const paddingRight = 25;
    const paddingTop = 10;
    const paddingBottom = 10;
    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    const barHeight = Math.max(10, chartHeight / labels.length - 6);

    labels.forEach((label, i) => {
      const val = values[i];
      const barLen = (val / maxVal) * chartWidth;
      const y = paddingTop + i * (barHeight + 6);

      // Label on Left Y-Axis
      ctx.fillStyle = '#9ca3af';
      ctx.font = '9px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(label, paddingLeft - 6, y + barHeight / 2 + 3);

      // Horizontal Bar
      ctx.fillStyle = color;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(paddingLeft, y, barLen, barHeight, [0, 3, 3, 0]);
      else ctx.rect(paddingLeft, y, barLen, barHeight);
      ctx.fill();

      // Value label on Right
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(val, paddingLeft + barLen + 4, y + barHeight / 2 + 3);
    });
  }

  // Canvas Line Chart Renderer for 5-Minute Time Series
  function drawLineChart(canvas, values, color, labels) {
    const container = canvas.parentElement;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const width = rect.width || 280;
    const height = rect.height || 130;

    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    if (!values || values.length === 0) return;

    const maxVal = Math.max(...values, 4);
    const paddingX = 22;
    const paddingY = 22;
    const chartWidth = width - paddingX * 2;
    const chartHeight = height - paddingY * 2;
    const stepX = chartWidth / (values.length - 1 || 1);

    // Line Path
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;

    values.forEach((val, i) => {
      const x = paddingX + i * stepX;
      const y = height - paddingY - (val / maxVal) * chartHeight;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Fill area under line
    ctx.lineTo(paddingX + (values.length - 1) * stepX, height - paddingY);
    ctx.lineTo(paddingX, height - paddingY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.15)';
    ctx.fill();

    // Data points & X Labels
    values.forEach((val, i) => {
      const x = paddingX + i * stepX;
      const y = height - paddingY - (val / maxVal) * chartHeight;

      // Circle point
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // X axis time label
      if (labels && labels[i] && (i % 2 === 0 || i === labels.length - 1)) {
        ctx.fillStyle = '#9ca3af';
        ctx.font = '8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(labels[i], x, height - 5);
      }
    });
  }

  // WebSocket Client Setup
  function connectWebSocket() {
    console.log(`[dashboard] Connecting to WebSocket at ${WS_URL} ...`);
    const ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      console.log('[dashboard] WebSocket connected.');
      if (wsStatus) wsStatus.className = 'status-badge';
      if (wsText) wsText.textContent = 'Live System Sync';
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        const { type, data } = message;

        if (type === 'INIT') {
          console.log('[dashboard] WebSocket INIT received.');
          if (data) {
            if (data.reports) reportsState = extractReportsArray(data.reports);
            if (data.nodes) nodesState = extractNodesArray(data.nodes);
          }
          updateKPIs();
          renderFeedTable();
          renderAllCharts();
        } else if (type === 'report:new') {
          handleNewReport(data);
        } else if (type === 'report:updated') {
          handleUpdatedReport(data);
        } else if (type === 'node:updated') {
          handleNodeUpdated(data);
        }
      } catch (err) {
        console.error('[dashboard] WebSocket parse error:', err);
      }
    };

    ws.onclose = () => {
      console.warn('[dashboard] WebSocket disconnected. Reconnecting in 3s...');
      if (wsStatus) wsStatus.className = 'status-badge disconnected';
      if (wsText) wsText.textContent = 'Offline Reconnecting...';
      setTimeout(connectWebSocket, 3000);
    };

    ws.onerror = (err) => {
      console.error('[dashboard] WebSocket error:', err.message);
    };
  }

  // Handle window resizing
  window.addEventListener('resize', () => {
    renderAllCharts();
  });

  // On DOM Ready
  window.addEventListener('load', () => {
    fetchInitialData();
    connectWebSocket();
  });

})();
