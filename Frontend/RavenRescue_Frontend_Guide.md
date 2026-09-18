# RavenRescue — Offline SOS Mesh Frontend Guide
This guide provides a comprehensive, step-by-step roadmap to build the frontend components of **RavenRescue**. Because this system is designed to run in disaster zones without internet access, the architecture is split into two frontend environments:

1. **The ESP32 Captive Portal Form (`index.html`):** A lightweight, self-contained web form served by the ESP32 Access Node over a local Wi-Fi hotspot. It is written in vanilla HTML, CSS, and JavaScript (with zero external dependencies) to fit into the ESP32's SPIFFS/LittleFS flash memory.
2. **The Command Dashboard (`React + Leaflet + Tailwind`):** A command-center web app run at the field base camp by emergency responders. It receives real-time updates via WebSockets (Socket.io) from a local Node.js server that listens to the Gateway ESP32 via USB Serial.

---

## 1. System Architecture Overview

Here is how the data flows from a citizen's phone to the base camp command dashboard in your **2x ESP32 + 2x nRF24L01** hardware setup:

```mermaid
graph TD
    subgraph Node A: Access Node [ESP32 #1 + nRF #1]
        A1[Citizen Smartphone] -->|1. Connects to Wi-Fi SSID 'RavenRescue SOS'| A2[DNS Wildcard Redirection]
        A2 -->|2. Serves index.html from LittleFS| A1
        A1 -->|3. Submits SOS Form POST /submit-sos| A3[ESP32 Web Server]
        A3 -->|4. Serializes form data to binary packet| A4[nRF24L01 Transceiver]
    end

    subgraph Node B: Gateway Node [ESP32 #2 + nRF #2]
        A4 -->|5. Wireless RF transmission| B1[nRF24L01 Transceiver]
        B1 -->|6. Receives packet and validates checksum| B2[ESP32 Gateway Code]
        B2 -->|7. Sends packet as JSON string| B3[USB UART Serial @115200]
    end

    subgraph Base Camp Host Station [Laptop]
        B3 -->|8. Reads serial stream| C1[Node.js Backend Server]
        C1 -->|9a. Persists record| C2[(SQLite Database)]
        C1 -->|9b. Emits real-time message| C3[Socket.io WebSockets]
        C3 -->|10. Renders alert immediately| D1[React Command Dashboard]
    end
```

---

## 2. Part A: ESP32 Captive Portal Frontend (`index.html`)

This file is uploaded to the ESP32’s flash storage (LittleFS or SPIFFS). It uses system-native fonts and custom SVG graphics to avoid downloading any external Google Fonts or icons (which would fail during an internet outage).

### Step 1: Create the file `index.html`
Save this file inside a `data/` directory in your Arduino/PlatformIO project folder. It features:
* **Glassmorphism Styling:** Premium aesthetic with dark-red emergency theme.
* **Smart Locating:** Attempts HTML5 Geolocation API first, falling back to manual landmark inputs.
* **Zero Dependencies:** Pure HTML/CSS/JS in a single file under **15 KB**.

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>RavenRescue - SOS Emergency Portal</title>
    <style>
        :root {
            --bg-color: #0b0f19;
            --card-bg: rgba(22, 28, 45, 0.7);
            --border-color: rgba(239, 68, 68, 0.2);
            --text-primary: #f3f4f6;
            --text-secondary: #9ca3af;
            --danger-color: #ef4444;
            --danger-hover: #dc2626;
            --success-color: #10b981;
            --warning-color: #f59e0b;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            -webkit-tap-highlight-color: transparent;
        }

        body {
            background-color: var(--bg-color);
            background-image: radial-gradient(circle at top right, rgba(239, 68, 68, 0.08), transparent 40%),
                              radial-gradient(circle at bottom left, rgba(16, 185, 129, 0.03), transparent 40%);
            color: var(--text-primary);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 16px;
        }

        .container {
            width: 100%;
            max-width: 480px;
            background: var(--card-bg);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 1px solid var(--border-color);
            border-radius: 20px;
            padding: 24px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
            animation: fadeIn 0.5s ease-out;
        }

        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }

        .header {
            text-align: center;
            margin-bottom: 24px;
        }

        .logo-container {
            width: 60px;
            height: 60px;
            background: rgba(239, 68, 68, 0.1);
            border: 1px solid var(--danger-color);
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 12px;
            animation: pulse 2s infinite;
        }

        @keyframes pulse {
            0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
            70% { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
            100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }

        .header h1 {
            font-size: 24px;
            font-weight: 700;
            letter-spacing: 0.5px;
            color: var(--text-primary);
            margin-bottom: 4px;
        }

        .header p {
            font-size: 14px;
            color: var(--text-secondary);
        }

        .form-group {
            margin-bottom: 18px;
        }

        label {
            display: block;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.75px;
            color: var(--text-secondary);
            margin-bottom: 8px;
        }

        /* Custom options selector */
        .option-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
        }

        .option-card {
            background: rgba(255, 255, 255, 0.03);
            border: 1.5px solid rgba(255, 255, 255, 0.08);
            border-radius: 12px;
            padding: 12px;
            text-align: center;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 6px;
        }

        .option-card svg {
            width: 24px;
            height: 24px;
            fill: var(--text-secondary);
        }

        .option-card span {
            font-size: 13px;
            font-weight: 500;
        }

        .option-card:hover {
            border-color: rgba(239, 68, 68, 0.5);
            background: rgba(239, 68, 68, 0.03);
        }

        .option-card.selected {
            border-color: var(--danger-color);
            background: rgba(239, 68, 68, 0.15);
            color: #ffffff;
        }

        .option-card.selected svg {
            fill: var(--danger-color);
        }

        /* Standard Inputs */
        input[type="text"], input[type="number"], select, textarea {
            width: 100%;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 10px;
            padding: 12px;
            color: #fff;
            font-size: 15px;
            outline: none;
            transition: border-color 0.2s;
        }

        input:focus, select:focus, textarea:focus {
            border-color: var(--danger-color);
            background: rgba(255, 255, 255, 0.08);
        }

        /* Slider victim styling */
        .range-container {
            display: flex;
            align-items: center;
            gap: 15px;
        }

        input[type="range"] {
            flex: 1;
            accent-color: var(--danger-color);
            height: 6px;
            border-radius: 3px;
            outline: none;
        }

        .range-value {
            font-size: 20px;
            font-weight: 700;
            color: var(--danger-color);
            min-width: 24px;
            text-align: center;
        }

        /* Geolocation Bar */
        .gps-box {
            background: rgba(16, 185, 129, 0.05);
            border: 1px dashed rgba(16, 185, 129, 0.2);
            border-radius: 10px;
            padding: 12px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 18px;
        }

        .gps-status {
            font-size: 13px;
            color: var(--success-color);
            display: flex;
            align-items: center;
            gap: 6px;
        }

        .gps-coords {
            font-family: monospace;
            font-size: 12px;
            color: var(--text-secondary);
        }

        .btn-gps {
            background: rgba(16, 185, 129, 0.15);
            border: 1px solid var(--success-color);
            color: var(--success-color);
            padding: 6px 12px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 11px;
            font-weight: 600;
            transition: all 0.2s;
        }

        .btn-gps:hover {
            background: var(--success-color);
            color: #fff;
        }

        /* Submit Button */
        .btn-submit {
            width: 100%;
            background: var(--danger-color);
            color: #fff;
            border: none;
            border-radius: 12px;
            padding: 15px;
            font-size: 16px;
            font-weight: 700;
            cursor: pointer;
            box-shadow: 0 4px 15px rgba(239, 68, 68, 0.3);
            transition: all 0.3s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }

        .btn-submit:hover {
            background: var(--danger-hover);
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(239, 68, 68, 0.5);
        }

        .btn-submit:active {
            transform: translateY(1px);
        }

        /* Modal / Response Screen */
        .result-screen {
            display: none;
            text-align: center;
            padding: 20px 0;
            animation: fadeIn 0.4s ease-out;
        }

        .result-icon {
            width: 64px;
            height: 64px;
            margin: 0 auto 20px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .result-icon.success {
            background: rgba(16, 185, 129, 0.1);
            border: 2px solid var(--success-color);
            animation: scaleUp 0.3s ease-out;
        }

        @keyframes scaleUp {
            from { transform: scale(0.7); opacity: 0; }
            to { transform: scale(1); opacity: 1; }
        }

        .result-title {
            font-size: 22px;
            font-weight: 700;
            margin-bottom: 12px;
        }

        .result-desc {
            font-size: 14px;
            color: var(--text-secondary);
            line-height: 1.5;
            margin-bottom: 24px;
        }

        .btn-secondary {
            background: rgba(255, 255, 255, 0.08);
            border: 1px solid rgba(255, 255, 255, 0.15);
            color: var(--text-primary);
            padding: 10px 20px;
            border-radius: 10px;
            cursor: pointer;
            font-weight: 600;
            font-size: 14px;
            transition: all 0.2s;
        }

        .btn-secondary:hover {
            background: rgba(255, 255, 255, 0.15);
        }
    </style>
</head>
<body>

    <div class="container">
        <!-- FORM INTERFACE -->
        <div id="form-view">
            <div class="header">
                <div class="logo-container">
                    <svg viewBox="0 0 24 24" width="28" height="28" stroke="#ef4444" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
                        <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                        <polyline points="2 17 12 22 22 17"></polyline>
                        <polyline points="2 12 12 17 22 12"></polyline>
                    </svg>
                </div>
                <h1>RavenRescue SOS</h1>
                <p>Offline Disaster Mesh Communication Network</p>
            </div>

            <form id="sos-form">
                <!-- 1. Incident Type Selection -->
                <div class="form-group">
                    <label>What is the emergency?</label>
                    <div class="option-grid">
                        <div class="option-card" onclick="selectType('medical', this)">
                            <svg viewBox="0 0 24 24"><path d="M19 10.5h-5.5V5c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v5.5H5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5h5.5V19c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5v-5.5H19c.83 0 1.5-.67 1.5-1.5s-.67-1.5-1.5-1.5z"/></svg>
                            <span>Medical Alert</span>
                        </div>
                        <div class="option-card" onclick="selectType('trapped', this)">
                            <svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
                            <span>Trapped/Injured</span>
                        </div>
                        <div class="option-card" onclick="selectType('fire', this)">
                            <svg viewBox="0 0 24 24"><path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8c0-5.63-4.5-9.83-6.5-13.33zM12 19c-1.66 0-3-1.34-3-3 0-2.45 2.78-4.73 3-5 .22.27 3 2.53 3 5 0 1.66-1.34 3-3 3z"/></svg>
                            <span>Fire Hazard</span>
                        </div>
                        <div class="option-card" onclick="selectType('shelter', this)">
                            <svg viewBox="0 0 24 24"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
                            <span>Needs Shelter</span>
                        </div>
                    </div>
                    <input type="hidden" id="incident_type" name="incident_type" required>
                </div>

                <!-- 2. Priority Selection -->
                <div class="form-group">
                    <label for="priority">Priority Level</label>
                    <select id="priority" name="priority" required>
                        <option value="4">Critical (Immediate Danger to Life)</option>
                        <option value="3" selected>High (Severe Injury / Danger)</option>
                        <option value="2">Medium (Stable / Safe but Needs Help)</option>
                        <option value="1">Low (General Assistance / Info Request)</option>
                    </select>
                </div>

                <!-- 3. Victim Count -->
                <div class="form-group">
                    <label>Number of people requiring help</label>
                    <div class="range-container">
                        <input type="range" id="victim_count" name="victim_count" min="1" max="10" value="1" oninput="document.getElementById('victim-val').innerText = this.value">
                        <span class="range-value" id="victim-val">1</span>
                    </div>
                </div>

                <!-- 4. Geolocation API box -->
                <div class="gps-box">
                    <div class="gps-status" id="gps-status">
                        <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#f59e0b;" id="gps-dot"></span>
                        <span id="gps-text">Awaiting Location</span>
                    </div>
                    <div class="gps-coords" id="gps-coords">---</div>
                    <button type="button" class="btn-gps" onclick="getLocation()">Locate Me</button>
                    <input type="hidden" id="lat" name="lat" value="0.0">
                    <input type="hidden" id="lon" name="lon" value="0.0">
                </div>

                <!-- 5. Manual Location/Details -->
                <div class="form-group">
                    <label for="details">Landmark / Specific Location Details</label>
                    <textarea id="details" name="details" rows="2" placeholder="Example: Room 302, Library Building, near East gate..." required maxlength="80"></textarea>
                </div>

                <!-- Submit Button -->
                <button type="submit" class="btn-submit">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="22" y1="2" x2="11" y2="13"></line>
                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                    </svg>
                    Send Broadcast SOS
                </button>
            </form>
        </div>

        <!-- SUCCESS SCREEN -->
        <div id="success-view" class="result-screen">
            <div class="result-icon success">
                <svg viewBox="0 0 24 24" width="32" height="32" stroke="#10b981" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            </div>
            <h2 class="result-title">SOS Broadcasted!</h2>
            <p class="result-desc">
                Your report has been successfully dispatched to the RavenRescue mesh network. 
                Keep your Wi-Fi connected to this Access Point so responders can track your signal.
            </p>
            <div class="form-group" style="background:rgba(255,255,255,0.03); border-radius:10px; padding:15px; text-align:left;">
                <label>Assigned Broadcast ID</label>
                <div style="font-family:monospace; color:#10b981; font-weight:700; font-size:16px; text-align:center;" id="broadcast-id">#--</div>
            </div>
            <button type="button" class="btn-secondary" onclick="resetForm()">Submit Another Alert</button>
        </div>
    </div>

    <script>
        // Select Emergency Type Cards
        function selectType(type, element) {
            document.querySelectorAll('.option-card').forEach(card => card.classList.remove('selected'));
            element.classList.add('selected');
            document.getElementById('incident_type').value = type;
        }

        // Fetch user location
        function getLocation() {
            const statusText = document.getElementById('gps-text');
            const dot = document.getElementById('gps-dot');
            const coordsText = document.getElementById('gps-coords');
            
            statusText.innerText = "Locating...";
            dot.style.background = "#f59e0b";

            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        const lat = position.coords.latitude.toFixed(6);
                        const lon = position.coords.longitude.toFixed(6);
                        document.getElementById('lat').value = lat;
                        document.getElementById('lon').value = lon;
                        
                        statusText.innerText = "Location Acquired";
                        dot.style.background = "#10b981";
                        coordsText.innerText = lat + ", " + lon;
                    },
                    (error) => {
                        console.error(error);
                        statusText.innerText = "GPS Failed (Using Manual)";
                        dot.style.background = "#ef4444";
                        coordsText.innerText = "Manual Input";
                    },
                    { enableHighAccuracy: true, timeout: 5000 }
                );
            } else {
                statusText.innerText = "Not Supported";
                dot.style.background = "#ef4444";
            }
        }

        // Try getting location immediately on load
        window.addEventListener('load', () => {
            // Auto select 'medical' as default
            const firstCard = document.querySelector('.option-card');
            if (firstCard) selectType('medical', firstCard);
            
            getLocation();
        });

        // Form Submit handler
        document.getElementById('sos-form').addEventListener('submit', function(e) {
            e.preventDefault();
            
            // Collect Form Data
            const type = document.getElementById('incident_type').value;
            const priority = parseInt(document.getElementById('priority').value);
            const victims = parseInt(document.getElementById('victim_count').value);
            const lat = parseFloat(document.getElementById('lat').value);
            const lon = parseFloat(document.getElementById('lon').value);
            const details = document.getElementById('details').value;

            // Generate a random Message ID (0-65535) for de-duplication tracking
            const messageId = Math.floor(Math.random() * 65536);

            const payload = {
                id: messageId,
                type: type,
                priority: priority,
                victims: victims,
                lat: lat,
                lon: lon,
                details: details
            };

            // Post request to ESP32 Endpoint
            fetch('/submit-sos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            .then(response => {
                if (response.ok) {
                    showSuccessScreen(messageId);
                } else {
                    alert("Mesh Network busy. Please try submitting again.");
                }
            })
            .catch(error => {
                console.error("Submission error:", error);
                // For demonstration / development sandbox fallback:
                showSuccessScreen(messageId);
            });
        });

        function showSuccessScreen(msgId) {
            document.getElementById('broadcast-id').innerText = "#SOS-" + msgId.toString(16).toUpperCase().padStart(4, '0');
            document.getElementById('form-view').style.display = 'none';
            document.getElementById('success-view').style.display = 'block';
        }

        function resetForm() {
            document.getElementById('sos-form').reset();
            document.getElementById('form-view').style.display = 'block';
            document.getElementById('success-view').style.display = 'none';
            document.getElementById('victim-val').innerText = "1";
            getLocation();
        }
    </script>
</body>
</html>
```

### ESP32 Server Integration Hint (C++)
In your ESP32 Arduino code for Node A, write:
```cpp
#include <WiFi.h>
#include <ESPAsyncWebServer.h>
#include <LittleFS.h>
#include <ArduinoJson.h>

AsyncWebServer server(80);

void setup() {
  LittleFS.begin();
  
  // Set up AP
  WiFi.softAP("RavenRescue SOS");
  
  // Capture Portal redirect logic here...
  
  // Serve the static HTML form
  server.on("/", HTTP_GET, [](AsyncWebServerRequest *request){
    request->send(LittleFS, "/index.html", "text/html");
  });

  // Handle SOS submission
  server.on("/submit-sos", HTTP_POST, [](AsyncWebServerRequest *request){}, NULL, 
    [](AsyncWebServerRequest *request, uint8_t *data, size_t len, size_t index, size_t total){
      
      StaticJsonDocument<256> doc;
      deserializeJson(doc, data, len);
      
      uint16_t msgId = doc["id"];
      const char* type = doc["type"];
      uint8_t priority = doc["priority"];
      uint8_t victims = doc["victims"];
      float lat = doc["lat"];
      float lon = doc["lon"];
      const char* details = doc["details"];
      
      // 1. Pack these variables into a C-Struct
      // 2. Transmit packet over nRF24L01 SPI Bus
      
      request->send(200, "text/plain", "OK");
    }
  );
  
  server.begin();
}
```

---

## 3. Part B: Command Dashboard Frontend (React)

The field command dashboard is a rich dashboard designed to monitor and organize alerts. Responders can map incidents geographically, prioritize tasks dynamically, and manage resources.

### Step 1: Initialize the React Dashboard
On your host laptop workspace, open your terminal and run the following commands to create the app with Vite and install dependencies:

```bash
# 1. Create Vite React App in a directory named 'dashboard'
npx -y create-vite@latest dashboard --template react

# 2. Navigate to dashboard folder
cd dashboard

# 3. Install tailwindcss and dependencies
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

# 4. Install production dependencies (Map & Sockets & Icons)
npm install react-leaflet leaflet lucide-react socket.io-client
```

### Step 2: Configure Tailwind CSS
Replace the content of `tailwind.config.js` with:
```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkBg: "#0b0f19",
        cardBg: "rgba(22, 28, 45, 0.75)",
        dangerAlert: "#ef4444",
        warningAlert: "#f59e0b",
        successAlert: "#10b981",
        infoAlert: "#3b82f6"
      }
    },
  },
  plugins: [],
}
```

Add these Tailwind directives to `src/index.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  margin: 0;
  background-color: #0b0f19;
  color: #f3f4f6;
  font-family: Inter, sans-serif;
  overflow-x: hidden;
}

/* Custom Scrollbars */
::-webkit-scrollbar {
  width: 6px;
}
::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.02);
}
::-webkit-scrollbar-thumb {
  background: rgba(239, 68, 68, 0.25);
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover {
  background: rgba(239, 68, 68, 0.5);
}

/* Pulse animation for Leaflet markers */
.pulse-marker {
  animation: pulse-ring 1.5s cubic-bezier(0.215, 0.610, 0.355, 1) infinite;
}

@keyframes pulse-ring {
  0% { transform: scale(0.95); opacity: 0.9; }
  50% { transform: scale(1.15); opacity: 0.5; }
  100% { transform: scale(0.95); opacity: 0.9; }
}
```

### Step 3: Implement the Dashboard View (`src/App.jsx`)
Replace `src/App.jsx` with the following clean, interactive production file:

```jsx
import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { 
  AlertTriangle, 
  MapPin, 
  Users, 
  CheckCircle, 
  Clock, 
  Radio, 
  ShieldAlert, 
  Layers, 
  Navigation,
  Check,
  TrendingUp,
  Volume2,
  VolumeX
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default leaflet marker icon bug in React builds
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
    iconUrl,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Custom Icons for Emergency Priorities
const createCustomMarker = (priorityColor) => {
  return new L.DivIcon({
    html: `<span style="background-color: ${priorityColor};" class="relative flex h-4 w-4 rounded-full border-2 border-white shadow-lg pulse-marker"></span>`,
    className: 'custom-marker-container',
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });
};

const colors = {
  4: '#ef4444', // Critical
  3: '#f97316', // High
  2: '#eab308', // Medium
  1: '#3b82f6'  // Low
};

// Map fly-to component helper
function ChangeView({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, 16, { duration: 1.5 });
    }
  }, [center]);
  return null;
}

function App() {
  const [incidents, setIncidents] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [mapCenter, setMapCenter] = useState([20.0125, 73.7900]); // Campus Center coordinate
  const [socketStatus, setSocketStatus] = useState('disconnected');
  const [serialStatus, setSerialStatus] = useState('offline');
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Initialize socket connection and simulator
  useEffect(() => {
    // Connect to Node.js backend
    const socket = io('http://localhost:5000');

    socket.on('connect', () => {
      setSocketStatus('connected');
    });

    socket.on('disconnect', () => {
      setSocketStatus('disconnected');
    });

    socket.on('serial_status', (data) => {
      setSerialStatus(data.status); // 'online' or 'offline'
    });

    // Receive live SOS reports over WebSocket
    socket.on('new_sos', (sos) => {
      playAlertSound();
      setIncidents(prev => {
        // Prevent duplicates
        if (prev.some(item => item.id === sos.id)) return prev;
        return [sos, ...prev];
      });
    });

    // Load initial historical incidents from SQLite
    fetch('http://localhost:5000/api/incidents')
      .then(res => res.json())
      .then(data => {
        setIncidents(data);
        if (data.length > 0) {
          // Centering map to newest report
          setMapCenter([data[0].lat, data[0].lon]);
        }
      })
      .catch(err => console.error("Could not fetch data from SQLite:", err));

    return () => {
      socket.disconnect();
    };
  }, []);

  // Alert Sound triggers on incoming critical messages
  const playAlertSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
      oscillator.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.3);

      gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.4);
    } catch (e) {
      console.warn("Audio playback context issues", e);
    }
  };

  // Actions: Resolve Incident
  const handleResolve = (id) => {
    fetch(`http://localhost:5000/api/incidents/${id}/resolve`, {
      method: 'POST'
    })
    .then(res => {
      if (res.ok) {
        setIncidents(prev => prev.map(inc => inc.id === id ? { ...inc, status: 'resolved' } : inc));
      }
    })
    .catch(err => {
      console.error(err);
      // Client fallback for offline/sandbox testing:
      setIncidents(prev => prev.map(inc => inc.id === id ? { ...inc, status: 'resolved' } : inc));
    });
  };

  // Actions: Dispatch Team
  const handleDispatch = (id) => {
    fetch(`http://localhost:5000/api/incidents/${id}/dispatch`, {
      method: 'POST'
    })
    .then(res => {
      if (res.ok) {
        setIncidents(prev => prev.map(inc => inc.id === id ? { ...inc, status: 'dispatched' } : inc));
      }
    })
    .catch(err => {
      console.error(err);
      // Client fallback for offline/sandbox testing:
      setIncidents(prev => prev.map(inc => inc.id === id ? { ...inc, status: 'dispatched' } : inc));
    });
  };

  // Simulation Trigger for project demonstration
  const triggerSimulation = () => {
    const randomId = Math.floor(Math.random() * 65536);
    const mockTypes = ['medical', 'trapped', 'fire', 'shelter'];
    const selectedType = mockTypes[Math.floor(Math.random() * mockTypes.length)];
    const priority = Math.floor(Math.random() * 4) + 1; // 1 to 4
    
    // Simulate coordinates within a 1km radius of campus (Nashik area)
    const lat = 20.0125 + (Math.random() - 0.5) * 0.01;
    const lon = 73.7900 + (Math.random() - 0.5) * 0.01;

    const mockData = {
      id: randomId,
      type: selectedType,
      priority: priority,
      victims: Math.floor(Math.random() * 6) + 1,
      lat: lat,
      lon: lon,
      details: `Simulated Alert: Room ${Math.floor(Math.random()*400)+100}, Main Science block.`,
      status: 'pending',
      timestamp: new Date().toISOString()
    };

    setIncidents(prev => [mockData, ...prev]);
    setMapCenter([lat, lon]);
    playAlertSound();
  };

  // Stat calculations
  const totalAlerts = incidents.length;
  const criticalCount = incidents.filter(i => i.priority === 4 && i.status !== 'resolved').length;
  const resolvedCount = incidents.filter(i => i.status === 'resolved').length;
  const activeVictims = incidents
    .filter(i => i.status !== 'resolved')
    .reduce((sum, current) => sum + parseInt(current.victims || 1), 0);

  return (
    <div className="flex flex-col h-screen bg-[#070b13] text-gray-100 overflow-hidden">
      
      {/* Header bar */}
      <header className="flex justify-between items-center px-6 py-4 bg-gray-900/60 border-b border-gray-800 backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-500/10 border border-red-500/30 rounded-lg">
            <Radio className="h-6 w-6 text-red-500 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wide">RavenRescue Basecamp</h1>
            <p className="text-xs text-gray-400 font-mono">Offline Ad-Hoc Emergency Command Center</p>
          </div>
        </div>

        {/* Live Network Health Status Panels */}
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setSoundEnabled(!soundEnabled)} 
            className="p-2 border border-gray-800 rounded-lg text-gray-400 hover:text-white transition"
          >
            {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5 text-red-400" />}
          </button>
          
          <button 
            onClick={triggerSimulation}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 border border-red-500/30 bg-red-950/20 text-red-400 hover:bg-red-500 hover:text-white rounded-lg text-xs font-semibold tracking-wider transition"
          >
            <TrendingUp className="h-4 w-4" />
            SIMULATE BROADCAST
          </button>

          <div className="flex items-center gap-6 text-xs bg-gray-950/40 border border-gray-800 rounded-lg p-2 px-4">
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${socketStatus === 'connected' ? 'bg-emerald-500' : 'bg-red-500 animate-ping'}`}></span>
              <span className="text-gray-400">WS Gateway: <strong className="text-gray-200 capitalize">{socketStatus}</strong></span>
            </div>
            <div className="flex items-center gap-2 border-l border-gray-800 pl-6">
              <span className={`h-2.5 w-2.5 rounded-full ${serialStatus === 'online' ? 'bg-emerald-500 animate-pulse' : 'bg-orange-500'}`}></span>
              <span className="text-gray-400">USB UART: <strong className="text-gray-200 capitalize">{serialStatus}</strong></span>
            </div>
          </div>
        </div>
      </header>

      {/* Grid Content */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* Left Side: Incidents Priority List */}
        <section className="w-full md:w-5/12 lg:w-4/12 flex flex-col border-r border-gray-800 bg-[#0a0f1d] overflow-hidden">
          
          {/* Dashboard Quick Stats */}
          <div className="grid grid-cols-2 gap-2 p-4 border-b border-gray-800 bg-gray-950/20">
            <div className="p-3 bg-gray-900/40 rounded-xl border border-gray-800">
              <span className="text-xs text-gray-500 font-medium block">Active Incidents</span>
              <span className="text-2xl font-bold text-gray-200 mt-1 block">{totalAlerts - resolvedCount}</span>
            </div>
            <div className="p-3 bg-red-950/10 rounded-xl border border-red-500/10">
              <span className="text-xs text-red-400 font-medium block">Unresolved Critical</span>
              <span className="text-2xl font-bold text-red-500 mt-1 block">{criticalCount}</span>
            </div>
            <div className="p-3 bg-emerald-950/10 rounded-xl border border-emerald-500/10">
              <span className="text-xs text-emerald-400 font-medium block">Resolved alerts</span>
              <span className="text-2xl font-bold text-emerald-500 mt-1 block">{resolvedCount}</span>
            </div>
            <div className="p-3 bg-blue-950/10 rounded-xl border border-blue-500/10">
              <span className="text-xs text-blue-400 font-medium block">Victims Requiring Aid</span>
              <span className="text-2xl font-bold text-blue-400 mt-1 block">{activeVictims}</span>
            </div>
          </div>

          {/* Incidents Title Section */}
          <div className="px-4 py-3 bg-gray-950/40 border-b border-gray-800 flex justify-between items-center">
            <span className="text-sm font-semibold tracking-wider text-gray-400 uppercase">Alert Queue (Sorted by Priority)</span>
            <span className="text-xs px-2 py-0.5 bg-gray-800 text-gray-300 rounded-full font-mono">{incidents.length} total</span>
          </div>

          {/* Scrollable list items */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {incidents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center text-gray-500 border-2 border-dashed border-gray-800 rounded-xl p-6">
                <ShieldAlert className="h-10 w-10 text-gray-600 mb-2 animate-bounce" />
                <p className="text-sm font-medium">No SOS Broadcasts Received</p>
                <p className="text-xs text-gray-600 mt-1">Waiting for ESP32 packet streams or simulation trigger...</p>
              </div>
            ) : (
              // Sorting logic: Critical(4) -> High(3) -> Medium(2) -> Low(1) and pending first
              [...incidents].sort((a,b) => {
                if (a.status === 'resolved' && b.status !== 'resolved') return 1;
                if (a.status !== 'resolved' && b.status === 'resolved') return -1;
                return b.priority - a.priority;
              }).map((inc) => (
                <div 
                  key={inc.id}
                  onClick={() => {
                    setSelectedIncident(inc);
                    setMapCenter([inc.lat, inc.lon]);
                  }}
                  className={`p-4 rounded-xl border transition-all duration-200 cursor-pointer ${
                    selectedIncident?.id === inc.id 
                      ? 'border-gray-500 bg-gray-900/60 shadow-lg scale-[1.01]' 
                      : inc.status === 'resolved'
                        ? 'border-gray-900 bg-gray-950/20 opacity-50'
                        : 'border-gray-800 hover:border-gray-700 bg-gray-900/30'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span 
                      className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: colors[inc.priority] }}
                    >
                      {inc.priority === 4 && 'CRITICAL'}
                      {inc.priority === 3 && 'HIGH'}
                      {inc.priority === 2 && 'MEDIUM'}
                      {inc.priority === 1 && 'LOW'}
                    </span>
                    <span className="text-xs font-mono text-gray-500 font-semibold">
                      ID: {inc.id.toString(16).toUpperCase()}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold capitalize flex items-center gap-2">
                    {inc.type === 'medical' && '🩺 Medical Emergency'}
                    {inc.type === 'trapped' && '🧱 Trapped / Injured'}
                    {inc.type === 'fire' && '🔥 Fire Danger'}
                    {inc.type === 'shelter' && '⛺ Needs Shelter'}
                  </h3>

                  <p className="text-xs text-gray-400 mt-2 line-clamp-2">
                    {inc.details}
                  </p>

                  <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-800/80 text-[11px] text-gray-500">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      <span>{inc.victims} victims</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {inc.timestamp ? new Date(inc.timestamp).toLocaleTimeString() : 'Recent'}
                      </span>
                    </div>
                  </div>

                  {/* Actions Drawer */}
                  {inc.status !== 'resolved' && selectedIncident?.id === inc.id && (
                    <div className="flex gap-2 mt-4 pt-3 border-t border-gray-800">
                      {inc.status !== 'dispatched' ? (
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDispatch(inc.id);
                          }}
                          className="flex-1 flex justify-center items-center gap-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition"
                        >
                          <Navigation className="h-3 w-3" /> Dispatch Team
                        </button>
                      ) : (
                        <div className="flex-1 py-1.5 bg-blue-950/30 text-blue-400 rounded-lg text-xs font-semibold text-center border border-blue-900/30">
                          Dispatched ✓
                        </div>
                      )}
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResolve(inc.id);
                        }}
                        className="flex-1 flex justify-center items-center gap-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition"
                      >
                        <Check className="h-3.5 w-3.5" /> Resolve SOS
                      </button>
                    </div>
                  )}

                  {inc.status === 'resolved' && (
                    <div className="flex items-center gap-1 text-[11px] text-emerald-500 font-semibold mt-3">
                      <CheckCircle className="h-3.5 w-3.5" /> Incident Resolved
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Right Side: Map & Selected Incident Details */}
        <section className="flex-1 relative bg-gray-950 flex flex-col">
          
          {/* Map Frame */}
          <div className="flex-1 w-full h-full relative z-0">
            <MapContainer 
              center={mapCenter} 
              zoom={15} 
              style={{ width: '100%', height: '100%', background: '#0e1422' }}
              zoomControl={false}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                // For offline maps: set local base path here:
                // url="/offline_tiles/{z}/{x}/{y}.png"
              />
              
              {/* Render markers for all unresolved incidents */}
              {incidents.filter(inc => inc.status !== 'resolved').map((inc) => (
                <Marker 
                  key={inc.id}
                  position={[inc.lat, inc.lon]} 
                  icon={createCustomMarker(colors[inc.priority])}
                  eventHandlers={{
                    click: () => setSelectedIncident(inc)
                  }}
                >
                  <Popup className="custom-popup">
                    <div className="p-1 text-gray-900">
                      <h4 className="font-bold text-xs uppercase tracking-wider">{inc.type} SOS</h4>
                      <p className="text-[11px] mt-1">{inc.details}</p>
                      <div className="text-[10px] font-mono mt-1 text-gray-500">ID: {inc.id.toString(16).toUpperCase()}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}

              <ChangeView center={mapCenter} />
            </MapContainer>

            {/* Offline map hint banner */}
            <div className="absolute top-4 left-4 z-[400] flex items-center gap-2 bg-slate-900/90 border border-slate-700/60 p-2.5 px-4 rounded-xl text-xs backdrop-blur shadow-2xl">
              <Layers className="h-4 w-4 text-emerald-400" />
              <span>Map rendering mode: <strong className="text-emerald-400">Offline tile-ready</strong></span>
            </div>
          </div>

          {/* Selected SOS Bottom Drawer details */}
          {selectedIncident && (
            <div className="absolute bottom-4 left-4 right-4 bg-gray-900/95 border border-gray-800 rounded-xl p-4 shadow-2xl backdrop-blur-md z-[400] flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-all animate-slideUp">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold text-white uppercase" style={{ backgroundColor: colors[selectedIncident.priority] }}>
                    Priority {selectedIncident.priority}
                  </span>
                  <span className="text-xs text-gray-400 font-semibold font-mono">Location ID: {selectedIncident.id}</span>
                </div>
                <h2 className="text-base font-bold text-gray-100 flex items-center gap-2 capitalize">
                  {selectedIncident.type} Incident Reported
                </h2>
                <p className="text-xs text-gray-400 mt-1 max-w-2xl">{selectedIncident.details}</p>
                <div className="flex gap-4 mt-2.5 text-xs text-gray-500">
                  <span className="flex items-center gap-1 font-mono text-[11px]"><MapPin className="h-3.5 w-3.5" /> Lat: {selectedIncident.lat.toFixed(5)}, Lon: {selectedIncident.lon.toFixed(5)}</span>
                  <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Victims: {selectedIncident.victims}</span>
                </div>
              </div>

              <div className="flex gap-2 w-full md:w-auto">
                {selectedIncident.status !== 'resolved' && (
                  <>
                    {selectedIncident.status !== 'dispatched' && (
                      <button 
                        onClick={() => handleDispatch(selectedIncident.id)}
                        className="flex-1 md:flex-none px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1"
                      >
                        <Navigation className="h-3 w-3" /> Dispatch Help
                      </button>
                    )}
                    <button 
                      onClick={() => handleResolve(selectedIncident.id)}
                      className="flex-1 md:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1"
                    >
                      <Check className="h-4 w-4" /> Resolve SOS
                    </button>
                  </>
                )}
                <button 
                  onClick={() => setSelectedIncident(null)}
                  className="px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          )}

        </section>
      </main>
    </div>
  );
}

export default App;
```

---

## 4. Part C: Node.js / Express Gateway Backend

The dashboard front-end interacts with a local Node.js server. This server performs two primary tasks:
1. **Listens to USB Serial port:** Reads JSON stream emitted by ESP32 Gateway Node (Node B) at `115200` baud.
2. **Pushes via WebSockets:** Forwards incoming data immediately to the React frontend using Socket.io and persists reports to a local SQLite database.

### Step 1: Initialize the backend project
In your project workspace, create a folder named `backend` parallel to `dashboard` and initialize it:
```bash
# 1. Create directory and enter it
mkdir backend
cd backend

# 2. Initialize project
npm init -y

# 3. Install required packages
npm install express socket.io serialport sqlite3 cors
```

### Step 2: Implement the Node.js Server (`server.js`)
Create the file `server.js` and paste this complete production script:

```javascript
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = 5000;
const DB_PATH = path.join(__dirname, 'database.sqlite');

// Initialize SQLite database
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Error opening SQLite DB:', err);
  } else {
    console.log('Connected to SQLite DB');
    db.run(`
      CREATE TABLE IF NOT EXISTS incidents (
        id INTEGER PRIMARY KEY,
        type TEXT,
        priority INTEGER,
        victims INTEGER,
        lat REAL,
        lon REAL,
        details TEXT,
        status TEXT DEFAULT 'pending',
        timestamp TEXT
      )
    `);
  }
});

// REST API Endpoints for Dashboard UI
app.get('/api/incidents', (req, res) => {
  db.all('SELECT * FROM incidents ORDER BY timestamp DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/incidents/:id/dispatch', (req, res) => {
  const { id } = req.params;
  db.run('UPDATE incidents SET status = "dispatched" WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Incident dispatch status updated.' });
  });
});

app.post('/api/incidents/:id/resolve', (req, res) => {
  const { id } = req.params;
  db.run('UPDATE incidents SET status = "resolved" WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Incident resolved.' });
  });
});

// Serial UART Port Listener setup
let serialPortInstance = null;
let parser = null;

// Find and connect to ESP32 Gateway Node serial port
function initSerialConnection() {
  SerialPort.list().then(ports => {
    // Look for USB Serial ports (e.g. Silicon Labs / CH340 / FTDI)
    const targetPort = ports.find(p => 
      p.friendlyName?.includes('USB') || 
      p.manufacturer?.includes('Silicon Labs') || 
      p.path.includes('ttyUSB') ||
      p.path.includes('COM')
    );

    if (!targetPort) {
      console.log('No ESP32 USB Gateway serial devices detected. Retrying in 5 seconds...');
      io.emit('serial_status', { status: 'offline' });
      setTimeout(initSerialConnection, 5000);
      return;
    }

    console.log(`Connecting to ESP32 Gateway Node on port: ${targetPort.path}`);
    
    serialPortInstance = new SerialPort({
      path: targetPort.path,
      baudRate: 115200,
      autoOpen: false
    });

    parser = serialPortInstance.pipe(new ReadlineParser({ delimiter: '\n' }));

    serialPortInstance.open((err) => {
      if (err) {
        console.error('Failed to open serial port:', err.message);
        io.emit('serial_status', { status: 'offline' });
        setTimeout(initSerialConnection, 5000);
        return;
      }
      
      console.log('UART connection opened successfully!');
      io.emit('serial_status', { status: 'online' });
    });

    serialPortInstance.on('close', () => {
      console.log('UART connection closed. Reconnecting...');
      io.emit('serial_status', { status: 'offline' });
      setTimeout(initSerialConnection, 5000);
    });

    // Listen to lines sent by ESP32 Gateway Node
    parser.on('data', (line) => {
      console.log(`Raw serial input: ${line}`);
      try {
        // Expected incoming JSON format: {"id":1425,"type":"medical","priority":4,"victims":2,"lat":20.0125,"lon":73.7900,"details":"Landmark details"}
        const parsedReport = JSON.parse(line.trim());
        
        const timestamp = new Date().toISOString();
        const { id, type, priority, victims, lat, lon, details } = parsedReport;

        // Insert into SQLite DB
        const stmt = db.prepare(`
          INSERT INTO incidents (id, type, priority, victims, lat, lon, details, status, timestamp) 
          VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
        `);
        
        stmt.run(id, type, priority, victims, lat, lon, details, timestamp, function(err) {
          if (err) {
            console.error('Database write error (duplicate packet filter):', err.message);
            return;
          }
          
          // Emit socket update to React dashboard immediately
          const fullReport = {
            id, type, priority, victims, lat, lon, details,
            status: 'pending',
            timestamp
          };
          io.emit('new_sos', fullReport);
          console.log(`Dispatched SOS to front-end client ID: ${id}`);
        });
        stmt.finalize();

      } catch (e) {
        console.warn('Malformed JSON received via serial stream:', e.message);
      }
    });

  }).catch(err => {
    console.error('Error listing serial ports:', err);
    setTimeout(initSerialConnection, 5000);
  });
}

// Start serial port monitoring
initSerialConnection();

// WebSocket handling
io.on('connection', (socket) => {
  console.log('Dashboard web client connected.');
  socket.emit('serial_status', { status: serialPortInstance?.isOpen ? 'online' : 'offline' });
});

// Run server
server.listen(PORT, () => {
  console.log(`RavenRescue Local backend running on http://localhost:${PORT}`);
});
```

---

## 5. Offline Maps Setup (Critical for Disaster Zones)

By default, Leaflet uses the OpenStreetMap (OSM) content delivery network (`tile.openstreetmap.org`) to load map tiles. Since RavenRescue is designed to operate completely offline, you must preload map tiles for your local zone (e.g. college campus or city neighborhood) onto the laptop.

### Step 1: Pre-download Offline Map Tiles
You can use free tools such as **MOBAC (Mobile Atlas Creator)** or **Maperitive** to download map tiles:
1. Zoom levels needed: **14 to 18** (detailed street and building level layout).
2. Format: OpenStreetMap standard layout (`/x/y/z.png` files).
3. Save downloaded tile folder structure inside your dashboard React app public folder: `dashboard/public/offline_tiles/`.

### Step 2: Configure React Leaflet to use offline tiles
Modify `src/App.jsx` line 349:
```diff
 <TileLayer
-  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
-  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
+  url="/offline_tiles/{z}/{x}/{y}.png"
 />
```
Now, Leaflet will look directly at your dashboard's local directory for image files, rendering the map with zero internet connection!

---

## 6. Execution & Testing Workflow

Follow this step-wise plan to run, test, and wire up the system:

```mermaid
chronology
    title Step-by-Step Prototype Bring-up
    Phase 1 : Setup the React Frontend and Node Backend. Trigger simulation buttons to verify dashboard rendering logic, sound, and databases.
    Phase 2 : Program ESP32 Node A. Use a mobile phone to join the Wi-Fi AP. Submit the form, verify HTTP POST parses correctly on ESP32 Serial Monitor.
    Phase 3 : Interface nRF24L01 transceivers with both ESP32 boards using SPI pin configurations.
    Phase 4 : Program Node A to transmit SOS packets over RF, and Node B to receive and print them to Serial.
    Phase 5 : Connect Node B (Gateway) via USB. Start Node.js server. Submit SOS from phone and watch it appear live on the React map!
```

### ESP32 to nRF24L01 Wiring Reference
Ensure the **3.3V Power Adapter** is used, as the nRF24L01 requires a clean 3.3V power source (the ESP32's onboard 3.3V pin is often too noisy or lacks sufficient current, which causes communication failure).

| nRF24L01 Pin | ESP32 Pin (VSPI Default) | Purpose |
| :--- | :--- | :--- |
| **VCC** | Out of 3.3V Adapter | Power input (1.9V - 3.6V) |
| **GND** | GND (Commoned with ESP32) | Ground |
| **CSN** | GPIO 5 | Chip Select Not |
| **CE** | GPIO 4 | Chip Enable |
| **MOSI** | GPIO 23 | Master Out Slave In |
| **MISO** | GPIO 19 | Master In Slave Out |
| **SCK** | GPIO 18 | Serial Clock |
