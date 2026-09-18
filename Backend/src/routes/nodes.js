const express = require('express');
const { nodes, syncQueue } = require('../db/models');
const eventBus = require('../utils/eventBus');

const router = express.Router();

const VALID_NODE_STATUSES = ['ONLINE', 'OFFLINE'];

/** GET /api/nodes?status=&nodeType= */
router.get('/', (req, res) => {
  const { status, nodeType } = req.query;
  let allNodes = nodes.getAllNodes();

  if (status) allNodes = allNodes.filter((n) => n.status === status);
  if (nodeType) allNodes = allNodes.filter((n) => n.node_type === nodeType);

  res.json({ count: allNodes.length, nodes: allNodes });
});

/** GET /api/nodes/:nodeId */
router.get('/:nodeId', (req, res) => {
  const node = nodes.getNodeById(req.params.nodeId);
  if (!node) return res.status(404).json({ error: 'Node not found' });
  res.json(node);
});

/**
 * PATCH /api/nodes/:nodeId  { status?, batteryStatus? }
 * Manual override for node status and/or battery level — nodes are
 * otherwise kept up to date automatically by the ingestion pipeline.
 */
router.patch('/:nodeId', (req, res) => {
  const node = nodes.getNodeById(req.params.nodeId);
  if (!node) return res.status(404).json({ error: 'Node not found' });

  const { status, batteryStatus } = req.body;

  if (status !== undefined) {
    if (!VALID_NODE_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${VALID_NODE_STATUSES.join(', ')}` });
    }
    nodes.updateNodeStatus(req.params.nodeId, status);
  }

  if (batteryStatus !== undefined) {
    const battery = Number(batteryStatus);
    if (!Number.isInteger(battery) || battery < 0 || battery > 100) {
      return res.status(400).json({ error: 'batteryStatus must be an integer between 0 and 100' });
    }
    nodes.updateBatteryStatus(req.params.nodeId, battery);
  }

  const updated = nodes.getNodeById(req.params.nodeId);
  syncQueue.enqueue({ tableName: 'nodes', recordId: req.params.nodeId, operation: 'UPDATE', payload: updated });
  eventBus.emit('node:updated', updated);

  res.json(updated);
});

module.exports = router;
