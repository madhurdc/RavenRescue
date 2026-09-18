const WS_URL = 'ws://localhost:4000/ws';

/**
 * Connect to backend WebSocket and subscribe to events.
 * @param {Function} onMessage - Callback function when a message is received: (type, data) => void
 * @returns {Function} Unsubscribe/disconnect function
 */
export function connectWebSocket(onMessage) {
  let ws = null;
  let isClosed = false;
  let reconnectTimeout = null;

  function connect() {
    if (isClosed) return;

    try {
      ws = new WebSocket(WS_URL);

      ws.onopen = () => {
        console.log('[websocket] Connected to backend live stream');
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message && message.type) {
            onMessage(message.type, message.data, message.timestamp);
          }
        } catch (err) {
          console.error('[websocket] Message parse error:', err.message);
        }
      };

      ws.onclose = () => {
        if (!isClosed) {
          console.warn('[websocket] Connection closed. Reconnecting in 3 seconds...');
          reconnectTimeout = setTimeout(connect, 3000);
        }
      };

      ws.onerror = (err) => {
        console.error('[websocket] Connection error:', err);
      };
    } catch (err) {
      console.error('[websocket] Initialization error:', err.message);
      if (!isClosed) {
        reconnectTimeout = setTimeout(connect, 3000);
      }
    }
  }

  connect();

  return function disconnect() {
    isClosed = true;
    if (reconnectTimeout) clearTimeout(reconnectTimeout);
    if (ws) ws.close();
  };
}
