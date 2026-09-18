const { EventEmitter } = require('events');

/**
 * Shared event bus for the whole backend.
 *
 * The ingestion pipeline emits events here ('report:new', 'packet:duplicate',
 * 'packet:invalid') without knowing or caring who's listening. The future
 * WebSocket module (Module 5) will subscribe to these to push live updates
 * to the dashboard — this keeps ingestion and real-time delivery decoupled.
 */
const eventBus = new EventEmitter();

module.exports = eventBus;
