const PDFDocument = require('pdfkit');
const { formatDuration } = require('../utils/formatDuration');

const SECTION_GAP = 1.2;

function writeStageLine(doc, label, stage) {
  if (!stage || stage.sampleSize === 0) {
    doc.text(`${label}: no data yet`);
    return;
  }
  doc.text(
    `${label}: avg ${formatDuration(stage.avgMs)}  |  min ${formatDuration(stage.minMs)}  |  ` +
      `max ${formatDuration(stage.maxMs)}  (n=${stage.sampleSize})`
  );
}

/**
 * Streams a PDF incident summary report directly to an HTTP response.
 * `data` is the combined output of the Module 5 analytics queries plus the
 * list of currently active critical reports (see routes/export.js).
 */
function generateIncidentSummaryPdf(res, data) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="incident-summary.pdf"');
  doc.pipe(res);

  // --- Header ---
  doc.fontSize(20).text('Emergency Incident Summary Report', { align: 'center' });
  doc.moveDown(0.3);
  doc
    .fontSize(10)
    .fillColor('gray')
    .text(`Generated: ${new Date().toISOString()}`, { align: 'center' });
  doc.fillColor('black');
  doc.moveDown(SECTION_GAP);

  // --- Summary ---
  const s = data.summary;
  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(11);
  doc.text(`Total reports ever received: ${s.totalReports}`);
  doc.text(`Active: ${s.totalActive}   Critical (active): ${s.totalCriticalActive}   Resolved: ${s.totalResolved}`);
  doc.text(`People affected (active reports): ${s.peopleAffectedActive}`);
  doc.text(`Nodes online: ${s.onlineNodes} / ${s.totalNodes}`);
  doc.moveDown(SECTION_GAP);

  // --- Distribution ---
  const d = data.distribution;
  const summarizeCounts = (rows, key) => rows.map((r) => `${r[key]} (${r.count})`).join(', ') || 'none';
  doc.fontSize(14).text('Distribution', { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(11);
  doc.text(`By type: ${summarizeCounts(d.byType, 'type')}`);
  doc.text(`By priority: ${summarizeCounts(d.byPriority, 'priority')}`);
  doc.text(`By status: ${summarizeCounts(d.byStatus, 'status')}`);
  doc.moveDown(SECTION_GAP);

  // --- Response times ---
  doc.fontSize(14).text('Response Time Statistics', { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(11);
  writeStageLine(doc, 'Received -> Acknowledged', data.responseTimes.receivedToAcknowledged);
  writeStageLine(doc, 'Acknowledged -> Resolved', data.responseTimes.acknowledgedToResolved);
  writeStageLine(doc, 'Received -> Resolved (end to end)', data.responseTimes.receivedToResolved);
  doc.moveDown(SECTION_GAP);

  // --- Delivery ---
  const del = data.delivery;
  doc.fontSize(14).text('Packet Delivery', { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(11);
  doc.text(
    `Total packets: ${del.totalMetrics}   Delivered: ${del.delivered ?? 0}   ` +
      `Success rate: ${del.deliverySuccessRate != null ? del.deliverySuccessRate.toFixed(1) + '%' : 'N/A'}`
  );
  doc.text(
    `Avg latency: ${del.avgLatencyMs != null ? Math.round(del.avgLatencyMs) + 'ms' : 'N/A'}   ` +
      `Avg hop count: ${del.avgHopCount != null ? del.avgHopCount.toFixed(2) : 'N/A'}   ` +
      `Duplicates observed: ${del.totalDuplicates}`
  );
  doc.moveDown(SECTION_GAP);

  // --- Node reliability ---
  doc.fontSize(14).text('Node Reliability', { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(10);
  if (data.nodeReliability.length === 0) {
    doc.text('No nodes registered yet.');
  } else {
    data.nodeReliability.forEach((n) => {
      const battery = n.batteryStatus != null ? `${n.batteryStatus}%` : 'N/A';
      doc.text(
        `${n.nodeId}  [${n.nodeType}]  ${n.status}  battery: ${battery}  ` +
          `reports originated: ${n.reportsOriginated}  duplicates observed: ${n.duplicatesObserved}`
      );
    });
  }
  doc.moveDown(SECTION_GAP);

  // --- Flags ---
  const f = data.flags;
  doc.fontSize(14).text('Special Handling Flags', { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(11);
  doc.text(`Elderly/disability involved: ${f.elderlyOrDisabilityTotal} total (${f.elderlyOrDisabilityActive} active)`);
  doc.text(`Immediate rescue required: ${f.immediateRescueTotal} total (${f.immediateRescueActive} active)`);
  doc.moveDown(SECTION_GAP);

  // --- Active critical reports ---
  doc.fontSize(14).text('Active Critical Reports', { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(9);
  if (data.criticalReports.length === 0) {
    doc.fontSize(11).text('None currently active.');
  } else {
    data.criticalReports.forEach((r) => {
      doc.text(
        `#${r.report_id}  ${r.emergency_type}  @ ${r.location}  people: ${r.people_count}  ` +
          `status: ${r.status}  received: ${r.received_at}`
      );
    });
  }

  doc.end();
}

module.exports = { generateIncidentSummaryPdf };
