const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const config = require('./config');
const { db } = require('./db');

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan(config.nodeEnv === 'development' ? 'dev' : 'combined'));

/**
 * Health check confirms both the HTTP server and the SQLite connection
 * are alive. Useful for the dashboard (or a load balancer) to poll.
 */
app.get('/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', env: config.nodeEnv, dbConnected: true });
  } catch (err) {
    res.status(500).json({ status: 'error', dbConnected: false, error: err.message });
  }
});

const path = require('path');

app.use('/api', require('./routes'));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Centralized error handler — guarantees every error response is JSON,
// including malformed request bodies, instead of Express's default HTML.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
