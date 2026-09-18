# Admin Dashboard — Development Workflow

## Electron Desktop Application for the Offline Emergency Reporting System

---

## 1. Why Electron

### Electron Uses Node.js — A Familiar Stack

Electron wraps a Chromium browser window with a full **Node.js** backend. The team can use JavaScript/TypeScript for both the frontend (React) and the backend (main process), eliminating the need to learn a new language.

| Feature | Electron (Node.js) |
|---|---|
| Backend Language | **Node.js (JavaScript/TypeScript)** |
| Frontend Language | **React (JavaScript/TypeScript)** |
| App Size | ~150–300 MB (bundles Chromium) |
| Memory Usage | Moderate–High |
| USB Serial Access | Via `serialport` npm package |
| Local Database | Via `better-sqlite3` npm package |
| OS Integration | Full — notifications, tray, file system, etc. |
| Build & Packaging | `electron-builder` or `electron-forge` |
| Ecosystem | Massive — npm has a package for everything |

### Trade-offs Acknowledged

- **Larger app size** (~150–300 MB vs ~5–10 MB for Tauri) because Electron bundles its own Chromium engine.
- **Higher memory usage** compared to a Rust-backed alternative.
- These trade-offs are acceptable for a coordinator's laptop application where storage and memory are not constrained.

---

## 2. Architecture Overview

```text
┌─────────────────────────────────────────────────────┐
│                 ELECTRON SHELL                      │
│                                                     │
│  ┌───────────────────────────────────────────────┐  │
│  │       Renderer Process (React Frontend)       │  │
│  │                                               │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────────┐  │  │
│  │  │ Dash-    │ │ Offline  │ │ Analytics &  │  │  │
│  │  │ board    │ │ Map      │ │ Reports      │  │  │
│  │  └──────────┘ └──────────┘ └──────────────┘  │  │
│  │                                               │  │
│  │  ┌─────────────────────────────────────────┐  │  │
│  │  │    Electron IPC (ipcRenderer ↔ ipcMain) │  │  │
│  │  └─────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────┘  │
│                                                     │
│  ┌───────────────────────────────────────────────┐  │
│  │        Main Process (Node.js Backend)         │  │
│  │                                               │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────────┐  │  │
│  │  │ USB      │ │ SQLite   │ │ Cloud        │  │  │
│  │  │ Serial   │ │ Database │ │ Sync         │  │  │
│  │  └──────────┘ └──────────┘ └──────────────┘  │  │
│  └───────────────────────────────────────────────┘  │
│                                                     │
└─────────────────────────────────────────────────────┘
         │                          ▲
         │ USB Serial               │ Internet (when available)
         ▼                          │
  ┌──────────────┐         ┌────────────────┐
  │ Gateway Node │         │ Cloud Database │
  │   (ESP32)    │         │  (PostgreSQL)  │
  └──────────────┘         └────────────────┘
```

### Electron Process Model

Electron has two types of processes:

- **Main Process (Node.js):** Runs in the background. Has full access to the OS — file system, USB serial ports, SQLite, network. This is where all native/backend logic lives.
- **Renderer Process (Chromium):** Runs the React frontend in a browser window. Communicates with the Main Process via **IPC (Inter-Process Communication)**.

The React frontend **never** directly accesses the database, serial port, or file system. It always goes through IPC.

---

## 3. Offline-First Database Workflow

The application must be **fully functional without internet**. All data lives locally first, and syncs to the cloud only when connectivity is available.

### 3.1 Local Database — SQLite

SQLite is the primary data store. It lives as a single file on the user's machine and requires zero configuration or server processes.

**Setup Workflow:**

1. **Use the `better-sqlite3` npm package** in the Electron Main Process. It is synchronous, fast, and the most reliable SQLite binding for Node.js/Electron.
2. **Define the schema** based on the data model from the PRD:
   - `nodes` — node_id, node_type, status, last_seen, battery_status
   - `emergency_reports` — report_id, message_id, emergency_type, priority, people_count, location, source_node, status, received_at, acknowledged_at, resolved_at, assigned_to
   - `message_logs` — log_id, message_id, node_id, event_type, timestamp
   - `delivery_metrics` — metric_id, message_id, hop_count, latency_ms, duplicate_count, delivery_status
   - `sync_queue` — id, table_name, record_id, operation (INSERT/UPDATE/DELETE), payload_json, created_at, synced_at, sync_status
3. **Run migrations on app startup** — In the Main Process's `app.whenReady()` handler, check the database schema version and run any pending migration scripts.
4. **Store the database file** in Electron's `app.getPath('userData')` directory so it persists across app updates.
5. **Expose database operations via IPC handlers** — The React frontend calls `ipcRenderer.invoke('get-reports')`, `ipcRenderer.invoke('update-report-status', { id, status })`, etc. The Main Process handles all SQL.

### 3.2 Cloud Backup — Sync When Online

**Strategy: Change-Tracking Queue**

1. **Every local write** (new report received, status updated, etc.) also inserts a row into the `sync_queue` table with the operation type and payload.
2. **A background interval** in the Main Process periodically checks for internet connectivity (e.g., `require('dns').resolve('google.com', ...)` or a lightweight HTTP ping).
3. **When online:**
   - Read all unsynced rows from `sync_queue` (where `sync_status = 'pending'`).
   - Send them in batch to the cloud API using `axios` or `node-fetch`.
   - On success, mark rows as `synced` with a timestamp.
   - Pull any new data from the cloud (e.g., reports from other gateway stations, updated configurations).
4. **Conflict resolution:** Use a "last-write-wins" strategy with timestamps, or flag conflicts for manual resolution on the dashboard.

**Cloud Backend (minimal):**

- A lightweight Node.js/Express API deployed on Render/Railway.
- PostgreSQL database on Supabase or Neon.
- Endpoints: `POST /sync/push` (receive batches), `GET /sync/pull?since=<timestamp>` (send updates).

### 3.3 Workflow Summary

```text
Gateway ESP32
     │ USB Serial
     ▼
Main Process (Node.js) ──► SQLite (LOCAL, always available)
     │                           │
     │                           ▼
     │                    sync_queue table
     │                           │
     │                    [Internet detected?]
     │                           │
     │                      YES ─┤── NO: retry later
     │                           ▼
     │                    Cloud REST API
     │                           │
     │                           ▼
     │                    PostgreSQL (CLOUD BACKUP)
     ▼
Renderer Process (React) ◄── reads from SQLite via Electron IPC
```

---

## 4. Offline Map Workflow — Leaflet.js

The dashboard needs to display emergency locations on a map **without internet**.

### 4.1 Strategy: Pre-downloaded Map Tiles

Leaflet.js supports loading map tiles from local files instead of a tile server.

**Development Steps:**

1. **Identify the coverage area.** For a campus prototype, this is a small geographic bounding box (e.g., the university campus and its immediate surroundings).
2. **Download tiles ahead of time.** Use a tool like:
   - **QGIS** with the QuickMapServices plugin
   - **MapTiler Desktop**
   - **Custom Python scripts** to download tiles from OpenStreetMap for specific zoom levels (e.g., zoom 14–18) within the bounding box.
3. **Store tiles locally.** Place the downloaded tile images (PNG/JPG) in the app's resource directory, structured as `tiles/{z}/{x}/{y}.png`. Bundle them with the Electron app.
4. **Serve tiles via a custom Electron protocol or from the file system:**
   ```javascript
   // In the React frontend, point Leaflet to local tiles:
   L.tileLayer('file:///path/to/app/resources/tiles/{z}/{x}/{y}.png', {
     maxZoom: 18,
     attribution: '© OpenStreetMap contributors'
   })

   // Or register a custom protocol in the Main Process and use:
   L.tileLayer('app://tiles/{z}/{x}/{y}.png', { ... })
   ```
   The Main Process can register a custom protocol using `protocol.registerFileProtocol()` to serve tile files cleanly.
5. **Plot emergency reports on the map** using Leaflet markers. Each marker's position maps to the `location` field from the emergency report (campus sector/building coordinates).
6. **Custom markers by priority:**
   - 🔴 Critical — red pulsing marker
   - 🟡 Medium — yellow marker
   - 🟢 Low — green marker
7. **Marker popups** show report details: type, people affected, status, timestamp.
8. **Building/sector overlays:** Add GeoJSON polygons for campus buildings and sectors so coordinators can visually identify affected areas.

### 4.2 Map Feature Additions

- **Heatmap layer** — density of emergencies by area (using `leaflet.heat` plugin).
- **Node location markers** — show where each ESP32 node is physically deployed, with status indicators (online/offline).
- **Cluster markers** — when multiple reports come from the same area, use `Leaflet.markercluster` to group them.
- **Route/path view** — visualize the packet path from source node through relays to gateway.

---

## 5. Analytics & Reporting Workflow

The dashboard requires heavy analytics for emergency coordination and post-incident review.

### 5.1 Charting Library

Use **Recharts** (React-native charting built on D3) or **Chart.js** via `react-chartjs-2`. Both work fully offline since they render on the client with no external dependencies.

### 5.2 Real-Time Dashboard Panels

These are live panels that update as new packets arrive from the gateway:

| Panel | Description | Visualization |
|---|---|---|
| **Active Emergencies** | Live list of unresolved reports, sorted by priority | Sortable/filterable table with status badges |
| **Emergency Type Distribution** | Breakdown of current emergencies by type | Donut/pie chart |
| **Priority Distribution** | Count of Critical vs Medium vs Low | Stacked bar chart or traffic-light indicators |
| **People Affected** | Total people across all active emergencies | Large counter card with trend arrow |
| **Node Health Monitor** | Live status of every node (online, offline, last seen) | Status grid with green/red/yellow indicators |
| **Incoming Packet Feed** | Raw feed of packets as they arrive | Scrolling log/terminal view |
| **Map View** | Geographic distribution of emergencies | Leaflet map (Section 4) |

### 5.3 Historical Analytics Panels

These are computed from stored data for post-incident analysis and reporting:

| Panel | Description | Visualization |
|---|---|---|
| **Response Time Analysis** | Time from report received to acknowledged to resolved | Box plot or line chart over time |
| **Packet Delivery Metrics** | Success rate, average latency, hop counts, duplicate count | Multi-line chart with filters |
| **Emergency Trend Over Time** | Frequency of reports over hours/days | Area chart or histogram |
| **Type Frequency Analysis** | Which emergency types are most common | Horizontal bar chart |
| **Location Hotspots** | Which sectors/buildings generate the most reports | Heatmap on the offline map |
| **Node Reliability Report** | Uptime percentage, packet drop rate per node | Table with sparklines |
| **Peak Activity Hours** | When most emergencies occur | Radial/clock chart |

### 5.4 Data Packet Analysis

Deep inspection of the mesh network's performance:

1. **Packet Journey Tracker:**
   - For any given `messageId`, display the full path: which node created it, which relays forwarded it, how many hops, total latency, and whether duplicates were detected.
   - Visualize as a flowchart/graph diagram.

2. **Packet Loss Analysis:**
   - Compare packets sent (from node logs) vs packets received (at gateway).
   - Calculate delivery success rate per node, per time window.

3. **Duplicate Detection Report:**
   - How many duplicates were caught per message.
   - Which relay paths generated the most duplicates (indicates topology issues).

4. **Latency Breakdown:**
   - Per-hop latency analysis.
   - End-to-end latency distribution (histogram).

5. **Network Topology View:**
   - Auto-generated graph showing nodes and their connections based on packet forwarding logs.
   - Highlight bottleneck or failing nodes.

### 5.5 Report Generation

- **PDF Export:** Use a library like `jsPDF` or `html2canvas` + `jsPDF` to export any dashboard view or analytics panel as a PDF report.
- **CSV Export:** Allow raw data export of emergency reports, delivery metrics, and logs for external analysis.
- **Incident Summary Report:** Auto-generated post-incident report including:
  - Timeline of events
  - Total reports by type and priority
  - Response time statistics
  - Node performance summary
  - Map snapshot with emergency locations

### 5.6 Analytics Development Workflow

```text
Step 1: Define metrics and KPIs (from the panels above)
Step 2: Write SQL queries/aggregations in the Main Process
Step 3: Expose as IPC handlers (e.g., ipcMain.handle('get-response-time-stats', ...))
Step 4: Build React chart components consuming those handlers via ipcRenderer.invoke()
Step 5: Build filter/date-range controls for historical views
Step 6: Implement PDF/CSV export functionality
Step 7: Add real-time updates via Main Process → Renderer IPC events (webContents.send())
```

---

## 6. Additions from the PRD Analysis

After analyzing [emergency.md](file:///c:/Users/madhu/OneDrive/Desktop/code/Projects/FY%20Project/emergency.md), the following items from the PRD need to be explicitly incorporated into the dashboard workflow:

### 6.1 Report Status Lifecycle (from PRD Section 12 — Should-Have)

The PRD defines a status lifecycle that the dashboard must fully support:

```text
Reported → Received → Acknowledged → Resolved
```

**Dashboard additions:**
- Status update buttons on each emergency report card (mark as Acknowledged, Resolved).
- Status filter on the emergency list.
- Status transition timestamps stored in the database.
- Analytics on time spent in each status stage.

### 6.2 Admin Verification (from PRD Section 12 — Nice-to-Have)

- The dashboard should allow an admin/coordinator to **verify** incoming reports before escalating them.
- Add a verification workflow: `Unverified → Verified → Assigned → In Progress → Resolved`.
- Prevents false or duplicate reports from consuming resources.

### 6.3 Store-and-Forward Visibility (from PRD Section 12 — Nice-to-Have)

- When a relay node is unavailable and a message is queued for later forwarding, the dashboard should show the **queued/buffered status** of messages.
- Add a "Pending Relay" status indicator on the packet journey view.

### 6.4 Packet Compression Comparison (from PRD Section 12 — Nice-to-Have)

- The dashboard should display the **packet size** (raw JSON vs compressed binary).
- An analytics panel comparing compressed vs uncompressed packet sizes and their impact on transmission time.

### 6.5 4-Node Rerouting Demo (from PRD Section 12 — Nice-to-Have)

- The dashboard should visualize **dynamic rerouting** when a node goes down.
- Show the original path vs the rerouted path on the network topology view.
- Log rerouting events with timestamps.

### 6.6 Basic Encryption Status (from PRD Section 12 — Nice-to-Have)

- If encryption is implemented on the RF layer, the dashboard should display:
  - Whether a packet was encrypted.
  - Encryption type/algorithm used.
  - Decryption success/failure status.

### 6.7 Emergency Form Field: Elderly/Disability Flag (from PRD Section 9)

- The dashboard should **prominently highlight** reports that have the "Elderly/person with disability involved" or "Immediate rescue required" flags.
- These should appear as badges/icons on the report card and on the map marker.
- Analytics should track the frequency of these flags.

### 6.8 Node Battery Status (from PRD Section 13 — Data Model)

- The `nodes` table includes `battery_status`.
- The dashboard should display battery levels for each node and alert when battery is low.
- Add to the Node Health Monitor panel.

### 6.9 Hop Count & Expiry Time Display (from PRD Section 11)

- Every packet in the dashboard should show its **hop count** and whether it was approaching its **expiry time** when received.
- Expired or near-expiry packets should be flagged in the packet feed.

---

## 7. Complete Development Workflow — Step by Step

### Phase 1: Project Scaffolding (Week 1)

1. **Install Prerequisites:**
   - Node.js (LTS)
   - npm or yarn
   - Git

2. **Initialize the Electron + React Project:**

   Use `electron-forge` with the Vite + React template for the best developer experience:
   ```bash
   npm init electron-app@latest ./ -- --template=vite
   ```
   Then add React and TypeScript to the Vite configuration, or use a community template like `electron-vite` which provides first-class React support:
   ```bash
   npm create @quick-start/electron ./ -- --template react-ts
   ```

3. **Project Structure:**
   ```text
   /src
   ├── main/              ← Electron Main Process (Node.js)
   │   ├── index.ts       ← App entry, window creation
   │   ├── ipc/           ← IPC handler modules
   │   ├── database/      ← SQLite setup, migrations, queries
   │   ├── serial/        ← USB serial communication
   │   └── sync/          ← Cloud sync logic
   ├── renderer/          ← React Frontend (Chromium)
   │   ├── App.tsx
   │   ├── pages/
   │   ├── components/
   │   └── hooks/
   ├── preload/           ← Preload script (secure IPC bridge)
   │   └── index.ts
   └── shared/            ← Shared types/interfaces
       └── types.ts
   /resources/
   ├── tiles/             ← Offline map tiles
   └── icons/             ← App icons
   ```

4. **Install dependencies:**
   ```bash
   # Frontend
   npm install react-router-dom recharts leaflet react-leaflet jspdf

   # Main Process (native)
   npm install better-sqlite3 serialport axios

   # Dev dependencies
   npm install -D @types/better-sqlite3 electron-builder
   ```

5. **Configure the Preload Script:**
   The preload script is the secure bridge between the Renderer and Main processes. It exposes specific IPC channels to the React frontend using `contextBridge`:
   ```javascript
   // preload/index.ts
   const { contextBridge, ipcRenderer } = require('electron');

   contextBridge.exposeInMainWorld('electronAPI', {
     getReports: () => ipcRenderer.invoke('get-reports'),
     updateReportStatus: (id, status) => ipcRenderer.invoke('update-report-status', id, status),
     getNodeStatus: () => ipcRenderer.invoke('get-node-status'),
     getDeliveryMetrics: (from, to) => ipcRenderer.invoke('get-delivery-metrics', from, to),
     onNewReport: (callback) => ipcRenderer.on('new-emergency-report', (_event, data) => callback(data)),
     // ... more channels
   });
   ```

---

### Phase 2: Core Backend — Main Process (Weeks 2–3)

1. **SQLite Database Module:**
   - Initialize the database file in `app.getPath('userData')`.
   - Write migration scripts for all tables (run on app startup).
   - Write query functions for emergency reports, nodes, logs, metrics.
   ```javascript
   // database/index.ts
   const Database = require('better-sqlite3');
   const path = require('path');
   const { app } = require('electron');

   const dbPath = path.join(app.getPath('userData'), 'emergency.db');
   const db = new Database(dbPath);

   // Enable WAL mode for better concurrent read performance
   db.pragma('journal_mode = WAL');

   // Run migrations
   db.exec(`
     CREATE TABLE IF NOT EXISTS emergency_reports (
       report_id INTEGER PRIMARY KEY AUTOINCREMENT,
       message_id TEXT UNIQUE NOT NULL,
       emergency_type TEXT NOT NULL,
       priority TEXT NOT NULL,
       people_count INTEGER,
       location TEXT,
       source_node TEXT,
       status TEXT DEFAULT 'RECEIVED',
       received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
       acknowledged_at DATETIME,
       resolved_at DATETIME,
       assigned_to TEXT
     );
     -- ... more tables
   `);
   ```

2. **USB Serial Communication Module:**
   - Use the `serialport` npm package to open a connection to the Gateway ESP32.
   - Parse incoming JSON/binary packets from serial.
   - Validate packet fields (messageId, type, priority, etc.).
   - Insert valid packets into SQLite.
   - Send events to the Renderer process to notify the React frontend.
   ```javascript
   // serial/index.ts
   const { SerialPort } = require('serialport');
   const { ReadlineParser } = require('@serialport/parser-readline');

   function startSerialListener(portPath, mainWindow) {
     const port = new SerialPort({ path: portPath, baudRate: 115200 });
     const parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));

     parser.on('data', (line) => {
       const packet = JSON.parse(line);
       // Validate and store in SQLite
       // ...
       // Notify the React frontend
       mainWindow.webContents.send('new-emergency-report', packet);
     });
   }
   ```

3. **IPC Handlers:**
   Register all IPC handlers in the Main Process:
   ```javascript
   // ipc/reports.ts
   const { ipcMain } = require('electron');

   ipcMain.handle('get-reports', async (event, filters) => {
     return db.prepare('SELECT * FROM emergency_reports ORDER BY received_at DESC').all();
   });

   ipcMain.handle('update-report-status', async (event, id, status) => {
     db.prepare('UPDATE emergency_reports SET status = ? WHERE report_id = ?').run(status, id);
     // Also queue for cloud sync
     addToSyncQueue('emergency_reports', id, 'UPDATE', { status });
   });
   ```

4. **Cloud Sync Module:**
   - Implement the `sync_queue` table and write operations.
   - Use `setInterval` in the Main Process to periodically check connectivity.
   - Batch push/pull logic with the cloud API using `axios`.
   ```javascript
   // sync/index.ts
   const axios = require('axios');

   async function syncToCloud() {
     const pending = db.prepare("SELECT * FROM sync_queue WHERE sync_status = 'pending'").all();
     if (pending.length === 0) return;

     try {
       await axios.post('https://your-api.com/sync/push', { records: pending });
       const ids = pending.map(r => r.id);
       db.prepare(`UPDATE sync_queue SET sync_status = 'synced', synced_at = datetime('now') WHERE id IN (${ids.join(',')})`).run();
     } catch (err) {
       // No internet — will retry next cycle
     }
   }

   // Check every 30 seconds
   setInterval(syncToCloud, 30000);
   ```

---

### Phase 3: Frontend — React Dashboard (Weeks 3–5)

1. **Design System & Layout:**
   - Dark theme with emergency-appropriate color coding.
   - Sidebar navigation: Dashboard, Map, Reports, Analytics, Nodes, Packets, Settings.
   - Responsive layout with CSS Grid.

2. **Dashboard Home Page:**
   - Summary cards (total active, critical count, people affected, nodes online).
   - Live emergency feed.
   - Priority distribution chart.
   - Mini map preview.

3. **Map Page:**
   - Full-screen Leaflet map with offline tiles.
   - Emergency markers with priority-based styling.
   - Building/sector GeoJSON overlays.
   - Heatmap toggle.
   - Node location markers with status.

4. **Reports Page:**
   - Searchable, filterable, sortable table of all reports.
   - Status lifecycle controls (Acknowledge, Assign, Resolve).
   - Detail view with full packet journey.
   - Elderly/disability/rescue badges.

5. **Analytics Page:**
   - Date range picker.
   - Response time charts.
   - Emergency trends.
   - Type and priority distributions.
   - Location hotspots.
   - Peak activity analysis.

6. **Packet Analysis Page:**
   - Packet journey tracker (flow visualization).
   - Delivery success rates.
   - Duplicate detection report.
   - Latency histogram.
   - Network topology graph.

7. **Node Management Page:**
   - Node health grid.
   - Battery status.
   - Uptime history.
   - Last-seen timestamps.
   - Packet relay statistics per node.

8. **Settings Page:**
   - Serial port selection and connection management (list available COM ports via `SerialPort.list()`).
   - Cloud sync configuration (API URL, credentials).
   - Map tile management.
   - Export preferences.

---

### Phase 4: Integration & Real-Time Updates (Week 5)

1. **Electron IPC Event System:**
   When the Main Process receives a new packet via USB serial, it sends an event to the Renderer. React listens and updates the UI in real time:
   ```javascript
   // In a React component or hook:
   useEffect(() => {
     const cleanup = window.electronAPI.onNewReport((report) => {
       // Update state, show notification, refresh charts
       setReports(prev => [report, ...prev]);
     });
     return () => cleanup();
   }, []);
   ```

2. **Desktop Notifications:**
   Use Electron's `Notification` API to show OS-level notifications for critical emergencies:
   ```javascript
   // In Main Process:
   const { Notification } = require('electron');
   new Notification({
     title: '🚨 CRITICAL EMERGENCY',
     body: `Medical emergency at Building A — 3 people affected`,
     urgency: 'critical'
   }).show();
   ```

3. **System Tray:**
   - Add a system tray icon so the app runs in the background.
   - Show unread critical emergency count as a badge.
   - Right-click menu with quick actions.

---

### Phase 5: Report Export & PDF Generation (Week 6)

1. Generate PDF incident reports using `jsPDF`.
2. CSV export for raw data.
3. Automated post-incident summary generation.

---

### Phase 6: Testing & Polish (Weeks 6–7)

1. **Test USB serial** with actual ESP32 gateway node.
2. **Test offline operation** — disconnect internet, verify full functionality.
3. **Test cloud sync** — go offline, create data, go online, verify sync.
4. **Test map** — verify tile loading with no internet.
5. **Performance testing** — load hundreds of simulated reports.
6. **Build the final executable:**
   ```bash
   # Using electron-builder:
   npx electron-builder --win    # Produces .exe installer for Windows
   npx electron-builder --mac    # Produces .dmg for Mac
   npx electron-builder --linux  # Produces .AppImage / .deb for Linux
   ```
   Configure `electron-builder` in `package.json`:
   ```json
   {
     "build": {
       "appId": "com.emergency.dashboard",
       "productName": "Emergency Dashboard",
       "files": ["dist/**/*", "resources/**/*"],
       "win": { "target": "nsis" },
       "mac": { "target": "dmg" },
       "linux": { "target": "AppImage" },
       "extraResources": ["resources/tiles/**"]
     }
   }
   ```

---

## 8. Technology Stack Summary

| Layer | Technology |
|---|---|
| Desktop Shell | **Electron** |
| Frontend | **React + TypeScript + Vite** |
| Styling | **CSS (dark theme)** or Tailwind CSS |
| Charts | **Recharts** or Chart.js |
| Map | **Leaflet.js + react-leaflet** |
| Map Tiles | **Pre-downloaded OpenStreetMap tiles** (offline) |
| Backend (Main Process) | **Node.js (TypeScript)** |
| IPC Bridge | **Electron IPC + contextBridge (Preload)** |
| Local Database | **SQLite** (via `better-sqlite3`) |
| USB Serial | **`serialport` npm package** |
| Cloud Database | **PostgreSQL** (Supabase/Neon) |
| Cloud Sync API | **Node.js/Express** |
| PDF Export | **jsPDF** |
| CSV Export | **Custom or `papaparse`** |
| Notifications | **Electron Notification API** |
| Build & Packaging | **electron-builder** |

---

## 9. Future Prospects

### 9.1 Predictive Disaster Analysis Using Sensor Integration

Integrate environmental sensors into the node hardware to **predict natural disasters before they occur**:

- **Seismic Sensors (Accelerometers/MEMS):** Detect early tremors and P-waves that precede earthquakes. The system can issue pre-emptive warnings seconds to minutes before the main shock.
- **Flood Prediction Sensors:** Water level sensors, rain gauges, and soil moisture sensors deployed near rivers, drains, and low-lying areas. Combined with historical rainfall data, the system can predict flash flooding.
- **Gas & Smoke Detectors:** Detect hazardous gas leaks (CO, methane, LPG) or early-stage fires before they escalate. Nodes near laboratories, kitchens, or industrial areas can provide early fire warnings.
- **Weather Station Integration:** Temperature, humidity, barometric pressure, and wind speed sensors. Rapid pressure drops can indicate approaching storms or cyclones.
- **AI/ML Prediction Models:** Feed historical sensor data and past incident data into machine learning models (LSTM networks, Random Forests) to identify patterns that precede disasters. The dashboard would show a **risk forecast panel** with probability scores for different disaster types.

### 9.2 Multi-Campus / City-Scale Mesh Network

- Scale the system from a single campus to **multiple locations** connected via LoRa gateways and satellite backhaul.
- A central cloud dashboard aggregates data from all locations.
- Enable inter-campus coordination during large-scale disasters.

### 9.3 Drone Integration for Aerial Assessment

- Integrate with autonomous drones that can be dispatched from the dashboard.
- Drones carry cameras and sensors to assess hard-to-reach disaster zones.
- Live drone feeds displayed on the dashboard map.
- Automated damage assessment using computer vision.

### 9.4 Citizen Mobile Application

- While the MVP avoids app installation, a future version could offer a **dedicated mobile app** with:
  - Push notifications for area-wide alerts.
  - GPS-based automatic location tagging.
  - Photo/video attachment to emergency reports.
  - Real-time status tracking of submitted reports.
  - Offline caching with background sync.

### 9.5 AI-Powered Resource Allocation

- Use AI to **automatically suggest optimal resource allocation** based on:
  - Emergency type and severity.
  - Number of people affected.
  - Available responders and their locations.
  - Historical response time data.
- The dashboard would show recommended team assignments and routing.

### 9.6 Voice-Based SOS Reporting

- Add speech-to-text capabilities on the ESP32 captive portal so citizens can **speak** their emergency report instead of filling a form.
- Especially useful for injured, visually impaired, or elderly users.
- Processed locally using edge AI models (TinyML on ESP32-S3).

### 9.7 Integration with Government Emergency Services

- Provide standardized API integration with:
  - National Disaster Management Authority (NDMA) systems.
  - 112 Emergency Response Support System (ERSS).
  - State Disaster Response Force (SDRF) databases.
  - Hospital and ambulance dispatch systems.
- When internet is restored, automatically escalate unresolved critical emergencies to official channels.

### 9.8 Digital Twin of the Campus/Area

- Build a **3D digital twin** of the campus or deployment area.
- Overlay real-time emergency data, sensor readings, and node statuses on the 3D model.
- Simulate disaster scenarios for emergency preparedness training.
- Visualize evacuation routes dynamically based on which areas are affected.

### 9.9 Blockchain-Based Tamper-Proof Logging

- Store critical emergency reports and response actions on a **blockchain or distributed ledger**.
- Ensures that incident records cannot be altered after the fact.
- Useful for legal accountability, insurance claims, and government audits.

### 9.10 Wearable Device Integration

- Connect with wearables (smartwatches, fitness bands) to:
  - Detect falls, abnormal heart rates, or sudden inactivity.
  - Auto-generate emergency reports without user interaction.
  - Vibration alerts for hearing-impaired users during emergencies.

### 9.11 Solar-Powered Autonomous Nodes

- Deploy nodes with **solar panels and battery management systems** for permanent outdoor installation.
- Nodes operate indefinitely without external power.
- Suitable for rural areas, hiking trails, construction sites, and remote campuses.

### 9.12 Multilingual & Accessibility Expansion

- Support regional languages (Hindi, Marathi, Tamil, Telugu, etc.) on both the citizen form and the admin dashboard.
- Screen reader compatibility for visually impaired coordinators.
- High-contrast and large-font modes.
- Audio alerts with customizable tones for different emergency priorities.
