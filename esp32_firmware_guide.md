# ESP32 + nRF24L01 Firmware — 2-Node Emergency Prototype

> **Scope**: Firmware for the two ESP32 nodes only. No dashboard/backend code.

---

## Architecture

```text
Smartphone
    │  connects to Wi-Fi AP "EMERGENCY-SOS"
    ▼
┌─────────────────────────┐       nRF24L01 (2.4 GHz)       ┌────────────────────────┐
│   Node A — Access Node  │ ─────────────────────────────▶  │ Node B — Gateway Node  │
│  Wi-Fi AP + Captive     │                                 │  nRF24L01 Rx + Serial  │
│  Portal + SOS Form      │                                 │                        │
│  + nRF24L01 Tx          │                                 └───────────┬────────────┘
└─────────────────────────┘                                             │ USB Serial
                                                                        ▼
                                                                Laptop / Dashboard
```

---

## Prerequisites

- **Library**: Install **RF24 by TMRh20** in Arduino IDE → Sketch → Include Library → Manage Libraries → search `RF24`.
- **Board package**: `esp32` by Espressif installed in Board Manager.
- **Pins**: CE = GPIO 4, CSN = GPIO 5, SPI = default VSPI (SCK=18, MOSI=23, MISO=19).

---

## Node A — Access Node

### `access_node.ino`

```cpp
/*
 * ============================================================
 *  ACCESS NODE (Node A)
 *  Wi-Fi AP + Captive Portal + SOS Form + nRF24L01 Transmitter
 * ============================================================
 *  Board: ESP32 Dev Module
 *  Baud:  115200
 *  nRF24L01 Pins: CE=4, CSN=5, SCK=18, MOSI=23, MISO=19
 * ============================================================
 */

#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <SPI.h>
#include <RF24.h>

// ─── CONFIGURATION ──────────────────────────────────────────
const char* AP_SSID     = "EMERGENCY-SOS";
const char* AP_PASSWORD = "";          // Open network
const int   DNS_PORT    = 53;

// nRF24L01
#define CE_PIN   4
#define CSN_PIN  5
RF24 radio(CE_PIN, CSN_PIN);
const byte TX_ADDR[6] = "EMRGW";      // Must match gateway RX address

// ─── GLOBALS ────────────────────────────────────────────────
WebServer  webServer(80);
DNSServer  dnsServer;
uint16_t   messageCounter = 0;

// ─── HTML: EMERGENCY FORM ───────────────────────────────────
const char FORM_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Emergency SOS</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #0f0f1a;
            color: #e0e0e0;
            min-height: 100vh;
            padding: 16px;
        }

        .container { max-width: 420px; margin: 0 auto; }

        .header {
            text-align: center;
            padding: 20px 0 16px;
        }

        .header .icon { font-size: 48px; margin-bottom: 8px; }

        .header h1 {
            font-size: 22px;
            font-weight: 700;
            color: #ff4444;
            text-transform: uppercase;
            letter-spacing: 2px;
        }

        .header p { font-size: 13px; color: #888; margin-top: 4px; }

        .form-group { margin-bottom: 16px; }

        label {
            display: block;
            font-size: 13px;
            font-weight: 600;
            color: #aaa;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 6px;
        }

        select, input[type="text"] {
            width: 100%;
            padding: 12px 14px;
            border: 1px solid #2a2a3a;
            border-radius: 10px;
            background: #1a1a2e;
            color: #fff;
            font-size: 15px;
            appearance: none;
            -webkit-appearance: none;
            outline: none;
            transition: border-color 0.2s;
        }

        select:focus, input[type="text"]:focus { border-color: #ff4444; }

        select {
            background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23888' d='M6 8L1 3h10z'/%3E%3C/svg%3E");
            background-repeat: no-repeat;
            background-position: right 14px center;
            padding-right: 36px;
        }

        .priority-group { display: flex; gap: 8px; }

        .priority-btn {
            flex: 1;
            padding: 10px;
            border: 2px solid #2a2a3a;
            border-radius: 10px;
            background: #1a1a2e;
            color: #888;
            font-size: 13px;
            font-weight: 600;
            text-align: center;
            cursor: pointer;
            transition: all 0.2s;
        }

        .priority-btn.active-low    { border-color: #4CAF50; color: #4CAF50; background: #1a2e1a; }
        .priority-btn.active-medium { border-color: #FF9800; color: #FF9800; background: #2e2a1a; }
        .priority-btn.active-critical { border-color: #ff4444; color: #ff4444; background: #2e1a1a; }

        .checkbox-group { display: flex; flex-direction: column; gap: 10px; }

        .checkbox-item {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 14px;
            background: #1a1a2e;
            border: 1px solid #2a2a3a;
            border-radius: 10px;
            cursor: pointer;
        }

        .checkbox-item input[type="checkbox"] {
            width: 18px; height: 18px; accent-color: #ff4444;
        }

        .checkbox-item span { font-size: 14px; color: #ccc; }

        .submit-btn {
            width: 100%;
            padding: 16px;
            border: none;
            border-radius: 12px;
            background: linear-gradient(135deg, #ff4444, #cc0000);
            color: #fff;
            font-size: 16px; font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 2px;
            cursor: pointer;
            margin-top: 8px;
            transition: opacity 0.2s;
        }

        .submit-btn:active { opacity: 0.8; }

        .offline-badge {
            display: inline-block;
            padding: 4px 10px;
            background: #2e1a1a;
            border: 1px solid #ff4444;
            border-radius: 20px;
            font-size: 11px;
            color: #ff6666;
            margin-top: 8px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="icon">🚨</div>
            <h1>Emergency SOS</h1>
            <p>Offline Emergency Reporting</p>
            <span class="offline-badge">⚡ NO INTERNET REQUIRED</span>
        </div>

        <form action="/submit" method="POST">
            <div class="form-group">
                <label>Emergency Type</label>
                <select name="type" required>
                    <option value="" disabled selected>Select emergency type</option>
                    <option value="MEDICAL">🏥 Medical Emergency</option>
                    <option value="FIRE">🔥 Fire</option>
                    <option value="TRAPPED">🚧 Trapped / Stuck</option>
                    <option value="FOOD">🍞 Food Needed</option>
                    <option value="WATER">💧 Water Needed</option>
                    <option value="SHELTER">🏠 Shelter Needed</option>
                    <option value="OTHER">⚠️ Other</option>
                </select>
            </div>

            <div class="form-group">
                <label>Priority Level</label>
                <div class="priority-group">
                    <div class="priority-btn" onclick="setPriority('LOW', this)">LOW</div>
                    <div class="priority-btn" onclick="setPriority('MEDIUM', this)">MEDIUM</div>
                    <div class="priority-btn" onclick="setPriority('CRITICAL', this)">CRITICAL</div>
                </div>
                <input type="hidden" name="priority" id="priorityInput" value="MEDIUM" required>
            </div>

            <div class="form-group">
                <label>People Affected</label>
                <select name="people" required>
                    <option value="1">1</option>
                    <option value="2">2</option>
                    <option value="3">3</option>
                    <option value="4">4</option>
                    <option value="5">5+</option>
                </select>
            </div>

            <div class="form-group">
                <label>Location</label>
                <select name="location" required>
                    <option value="" disabled selected>Select location</option>
                    <option value="BUILDING_A">Building A</option>
                    <option value="BUILDING_B">Building B</option>
                    <option value="BUILDING_C">Building C</option>
                    <option value="GROUND_FLOOR">Ground Floor</option>
                    <option value="FLOOR_1">Floor 1</option>
                    <option value="FLOOR_2">Floor 2</option>
                    <option value="FLOOR_3">Floor 3</option>
                    <option value="OPEN_AREA">Open Area / Ground</option>
                    <option value="PARKING">Parking Area</option>
                    <option value="GATE">Main Gate</option>
                </select>
            </div>

            <div class="form-group">
                <label>Additional Info</label>
                <div class="checkbox-group">
                    <label class="checkbox-item">
                        <input type="checkbox" name="elderly" value="1">
                        <span>Elderly / Person with disability</span>
                    </label>
                    <label class="checkbox-item">
                        <input type="checkbox" name="rescue" value="1">
                        <span>Immediate rescue required</span>
                    </label>
                </div>
            </div>

            <button type="submit" class="submit-btn">🚨 Send SOS Report</button>
        </form>
    </div>

    <script>
        let people = 1;

        function setPriority(val, el) {
            document.getElementById('priorityInput').value = val;
            document.querySelectorAll('.priority-btn').forEach(b => {
                b.className = 'priority-btn';
            });
            el.classList.add('active-' + val.toLowerCase());
        }

        document.querySelectorAll('.priority-btn')[1].classList.add('active-medium');
    </script>
</body>
</html>
)rawliteral";

// ─── HTML: CONFIRMATION PAGE ────────────────────────────────
const char SUCCESS_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SOS Sent</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #0f0f1a; color: #e0e0e0;
            min-height: 100vh;
            display: flex; align-items: center; justify-content: center;
            padding: 16px;
        }
        .card { text-align: center; max-width: 400px; }
        .check { font-size: 64px; margin-bottom: 16px; }
        h1 { font-size: 22px; color: #4CAF50; margin-bottom: 8px; }
        p { color: #888; font-size: 14px; line-height: 1.6; margin-bottom: 24px; }
        .msg-id {
            display: inline-block; padding: 6px 16px;
            background: #1a2e1a; border: 1px solid #4CAF50;
            border-radius: 8px; font-family: monospace;
            font-size: 14px; color: #4CAF50; margin-bottom: 24px;
        }
        a {
            display: inline-block; padding: 12px 32px;
            background: linear-gradient(135deg, #ff4444, #cc0000);
            color: #fff; text-decoration: none;
            border-radius: 10px; font-weight: 600; font-size: 14px;
        }
    </style>
</head>
<body>
    <div class="card">
        <div class="check">✅</div>
        <h1>SOS Report Sent</h1>
        <p>Your emergency report has been transmitted to the coordination center.</p>
        <div class="msg-id">ID: %MSG_ID%</div>
        <br><br>
        <a href="/">Send Another Report</a>
    </div>
</body>
</html>
)rawliteral";

// ─── SEND PACKET VIA nRF24L01 ───────────────────────────────
// nRF24L01 max payload is 32 bytes. We send the JSON in chunks.
bool sendPacket(const String& packet) {
    int len = packet.length();
    int totalChunks = (len + 30) / 31;  // 1 byte header + 31 bytes data = 32

    Serial.print("[nRF] Sending ");
    Serial.print(totalChunks);
    Serial.println(" chunk(s)...");

    for (int i = 0; i < totalChunks; i++) {
        uint8_t buf[32];
        // Header byte: high nibble = chunk index, low nibble = total chunks
        buf[0] = (i << 4) | (totalChunks & 0x0F);

        int offset = i * 31;
        int chunkLen = min(31, len - offset);
        memcpy(buf + 1, packet.c_str() + offset, chunkLen);

        // Pad remaining with zeros
        if (chunkLen < 31) {
            memset(buf + 1 + chunkLen, 0, 31 - chunkLen);
        }

        bool ok = radio.write(buf, 32);
        if (!ok) {
            Serial.print("[nRF] Chunk ");
            Serial.print(i);
            Serial.println(" FAILED!");
            return false;
        }

        Serial.print("[nRF] Chunk ");
        Serial.print(i);
        Serial.println(" OK");

        if (i < totalChunks - 1) delay(5);  // Brief gap between chunks
    }

    Serial.println("[nRF] All chunks sent.");
    return true;
}

// ─── HANDLE FORM SUBMISSION ─────────────────────────────────
void handleFormSubmit() {
    String type     = webServer.arg("type");
    String priority = webServer.arg("priority");
    String people   = webServer.arg("people");
    String location = webServer.arg("location");
    String elderly  = webServer.hasArg("elderly") ? "1" : "0";
    String rescue   = webServer.hasArg("rescue")  ? "1" : "0";

    messageCounter++;
    String msgId = "A" + String(messageCounter, DEC);

    // Build compact JSON
    String packet = "{";
    packet += "\"id\":\"" + msgId + "\",";
    packet += "\"src\":\"NODE_A\",";
    packet += "\"type\":\"" + type + "\",";
    packet += "\"pri\":\"" + priority + "\",";
    packet += "\"ppl\":" + people + ",";
    packet += "\"loc\":\"" + location + "\",";
    packet += "\"eld\":" + elderly + ",";
    packet += "\"rsc\":" + rescue + ",";
    packet += "\"hop\":0,";
    packet += "\"ts\":" + String(millis());
    packet += "}";

    Serial.println("[FORM] SOS received:");
    Serial.println(packet);

    // Transmit via nRF24L01
    radio.stopListening();
    bool sent = sendPacket(packet);
    // Node A is TX-only so no need to startListening()

    Serial.println(sent ? "[nRF] Transmission SUCCESS" : "[nRF] Transmission FAILED");

    // Respond to phone
    String html = String(SUCCESS_HTML);
    html.replace("%MSG_ID%", msgId);
    webServer.send(200, "text/html", html);
}

// ─── SETUP ──────────────────────────────────────────────────
void setup() {
    Serial.begin(115200);
    delay(500);
    Serial.println("\n[ACCESS NODE] Starting...");

    // ── Wi-Fi Access Point ──
    WiFi.mode(WIFI_AP);
    WiFi.softAP(AP_SSID, AP_PASSWORD, 1, 0, 4);
    delay(200);

    IPAddress apIP(192, 168, 4, 1);
    IPAddress subnet(255, 255, 255, 0);
    WiFi.softAPConfig(apIP, apIP, subnet);

    Serial.print("[AP] SSID: ");
    Serial.println(AP_SSID);
    Serial.print("[AP] IP: ");
    Serial.println(WiFi.softAPIP());

    // ── DNS — redirect all domains to us (captive portal) ──
    dnsServer.start(DNS_PORT, "*", apIP);
    Serial.println("[DNS] Captive portal active — all domains → 192.168.4.1");

    // ── nRF24L01 ──
    if (!radio.begin()) {
        Serial.println("[nRF] ERROR: radio.begin() failed! Check wiring.");
    } else {
        radio.setPALevel(RF24_PA_HIGH);       // Range: LOW / HIGH / MAX
        radio.setDataRate(RF24_1MBPS);        // 1MBPS is reliable
        radio.setChannel(108);                // Channel 108 (avoid Wi-Fi interference)
        radio.setRetries(5, 15);              // 5×250µs delay, 15 retries
        radio.setPayloadSize(32);
        radio.openWritingPipe(TX_ADDR);
        radio.stopListening();                // TX mode
        Serial.println("[nRF] Radio initialized — TX mode");
    }

    // ── Web Server Routes ──
    webServer.on("/", HTTP_GET, []() {
        webServer.send(200, "text/html", FORM_HTML);
    });

    webServer.on("/submit", HTTP_POST, handleFormSubmit);

    // Captive portal detection endpoints
    webServer.on("/generate_204", HTTP_GET, []() {          // Android
        webServer.sendHeader("Location", "http://192.168.4.1/");
        webServer.send(302, "text/plain", "");
    });
    webServer.on("/connecttest.txt", HTTP_GET, []() {       // Windows
        webServer.sendHeader("Location", "http://192.168.4.1/");
        webServer.send(302, "text/plain", "");
    });
    webServer.on("/hotspot-detect.html", HTTP_GET, []() {   // Apple
        webServer.sendHeader("Location", "http://192.168.4.1/");
        webServer.send(302, "text/plain", "");
    });
    webServer.onNotFound([]() {                             // Everything else
        webServer.sendHeader("Location", "http://192.168.4.1/");
        webServer.send(302, "text/plain", "");
    });

    webServer.begin();
    Serial.println("[WEB] Server started on port 80");
    Serial.println("[ACCESS NODE] Ready.\n");
}

// ─── LOOP ───────────────────────────────────────────────────
void loop() {
    dnsServer.processNextRequest();
    webServer.handleClient();
}
```

---

## Node B — Gateway Node

### `gateway_node.ino`

```cpp
/*
 * ============================================================
 *  GATEWAY NODE (Node B)
 *  nRF24L01 Receiver + USB Serial Forwarder
 * ============================================================
 *  Board: ESP32 Dev Module
 *  Baud:  115200
 *  nRF24L01 Pins: CE=4, CSN=5, SCK=18, MOSI=23, MISO=19
 *
 *  Receives chunked packets from Node A, reassembles them,
 *  and prints the full JSON on Serial with prefix "SOS:".
 *  Your backend reads lines starting with "SOS:" from this port.
 * ============================================================
 */

#include <SPI.h>
#include <RF24.h>

// ─── CONFIGURATION ──────────────────────────────────────────
#define CE_PIN   4
#define CSN_PIN  5
RF24 radio(CE_PIN, CSN_PIN);
const byte RX_ADDR[6] = "EMRGW";   // Must match access node TX address

// ─── REASSEMBLY BUFFER ─────────────────────────────────────
// Max reassembled message: 15 chunks × 31 bytes = 465 bytes (more than enough)
char reassemblyBuf[512];
int  expectedChunks = 0;
int  receivedChunks = 0;
unsigned long lastChunkTime = 0;
const unsigned long CHUNK_TIMEOUT = 2000;  // 2s timeout to reset if chunks stall

// ─── DUPLICATE DETECTION ────────────────────────────────────
const int MAX_SEEN = 50;
String seenIds[MAX_SEEN];
int    seenIndex = 0;

bool isDuplicate(const String& msgId) {
    for (int i = 0; i < MAX_SEEN; i++) {
        if (seenIds[i] == msgId) return true;
    }
    return false;
}

void markSeen(const String& msgId) {
    seenIds[seenIndex] = msgId;
    seenIndex = (seenIndex + 1) % MAX_SEEN;
}

// ─── PROCESS COMPLETE PACKET ────────────────────────────────
void processPacket(const String& packet) {
    // Extract message ID for duplicate check
    int idStart = packet.indexOf("\"id\":\"");
    if (idStart >= 0) {
        idStart += 6;
        int idEnd = packet.indexOf("\"", idStart);
        String msgId = packet.substring(idStart, idEnd);

        if (isDuplicate(msgId)) {
            Serial.print("[GATEWAY] Duplicate ignored: ");
            Serial.println(msgId);
            return;
        }
        markSeen(msgId);
    }

    // Forward to laptop via Serial
    Serial.print("SOS:");
    Serial.println(packet);
}

// ─── SETUP ──────────────────────────────────────────────────
void setup() {
    Serial.begin(115200);
    delay(500);
    Serial.println("\n[GATEWAY NODE] Starting...");

    if (!radio.begin()) {
        Serial.println("[nRF] ERROR: radio.begin() failed! Check wiring.");
    } else {
        radio.setPALevel(RF24_PA_HIGH);
        radio.setDataRate(RF24_1MBPS);
        radio.setChannel(108);               // Must match access node
        radio.setPayloadSize(32);
        radio.openReadingPipe(1, RX_ADDR);
        radio.startListening();              // RX mode
        Serial.println("[nRF] Radio initialized — RX mode");
    }

    memset(reassemblyBuf, 0, sizeof(reassemblyBuf));

    Serial.println("[GATEWAY] Ready. Listening for SOS packets...\n");
    Serial.println("─────────────────────────────────────────────");
    Serial.println("  Output format:  SOS:{json_packet}");
    Serial.println("  Backend reads lines starting with 'SOS:'");
    Serial.println("─────────────────────────────────────────────\n");
}

// ─── LOOP ───────────────────────────────────────────────────
void loop() {
    // Reset reassembly if chunks stall
    if (receivedChunks > 0 && (millis() - lastChunkTime > CHUNK_TIMEOUT)) {
        Serial.println("[GATEWAY] Chunk timeout — resetting reassembly buffer.");
        memset(reassemblyBuf, 0, sizeof(reassemblyBuf));
        receivedChunks = 0;
        expectedChunks = 0;
    }

    if (radio.available()) {
        uint8_t buf[32];
        radio.read(buf, 32);

        // Parse header byte
        int chunkIndex  = (buf[0] >> 4) & 0x0F;
        int totalChunks = buf[0] & 0x0F;

        // Starting a new message?
        if (chunkIndex == 0) {
            memset(reassemblyBuf, 0, sizeof(reassemblyBuf));
            receivedChunks = 0;
            expectedChunks = totalChunks;
        }

        // Copy chunk data into reassembly buffer
        int offset = chunkIndex * 31;
        if (offset + 31 < (int)sizeof(reassemblyBuf)) {
            memcpy(reassemblyBuf + offset, buf + 1, 31);
        }

        receivedChunks++;
        lastChunkTime = millis();

        Serial.print("[nRF] Chunk ");
        Serial.print(chunkIndex);
        Serial.print("/");
        Serial.print(totalChunks - 1);
        Serial.println(" received");

        // All chunks received?
        if (receivedChunks >= expectedChunks && expectedChunks > 0) {
            String packet = String(reassemblyBuf);
            packet.trim();

            Serial.print("[GATEWAY] Full packet reassembled (");
            Serial.print(packet.length());
            Serial.println(" bytes)");

            processPacket(packet);

            // Reset for next message
            memset(reassemblyBuf, 0, sizeof(reassemblyBuf));
            receivedChunks = 0;
            expectedChunks = 0;
        }
    }
}
```

---

## Upload Order

| Step | Board | Sketch | Action |
|------|-------|--------|--------|
| 1 | Node A | `access_node.ino` | Flash and power on |
| 2 | Node B | `gateway_node.ino` | Flash, keep USB to laptop, open Serial Monitor (115200) |
| 3 | Phone | — | Connect to `EMERGENCY-SOS` Wi-Fi, fill form, submit |

---

## Testing

1. Open **Serial Monitor** on Node B at **115200 baud**.
2. On your phone, connect to **EMERGENCY-SOS** Wi-Fi.
3. Captive portal should auto-open. If not, browse to `http://192.168.4.1`.
4. Fill the form and hit **Send SOS Report**.
5. On Node B's Serial Monitor you should see:

```
[nRF] Chunk 0/3 received
[nRF] Chunk 1/3 received
[nRF] Chunk 2/3 received
[nRF] Chunk 3/3 received
[GATEWAY] Full packet reassembled (142 bytes)
SOS:{"id":"A1","src":"NODE_A","type":"MEDICAL","pri":"CRITICAL","ppl":3,"loc":"BUILDING_A","eld":0,"rsc":1,"hop":0,"ts":45230}
```

The backend (when built) reads lines starting with `SOS:` from the serial port.

---

## Packet Format

```json
{
    "id":   "A1",
    "src":  "NODE_A",
    "type": "MEDICAL",
    "pri":  "CRITICAL",
    "ppl":  3,
    "loc":  "BUILDING_A",
    "eld":  0,
    "rsc":  1,
    "hop":  0,
    "ts":   45230
}
```

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `radio.begin()` fails | Check CE/CSN wiring. Add a 10µF capacitor across nRF VCC/GND. |
| Chunks fail to send | Lower `RF24_PA_HIGH` to `RF24_PA_LOW` for close-range testing. |
| Captive portal won't auto-open | Browse to `http://192.168.4.1` manually. Tap "Stay connected" on Android. |
| Serial output garbled | Confirm baud rate is 115200 in both sketch and Serial Monitor. |
| Only some chunks arrive | Increase retry count: `radio.setRetries(5, 15)`. Add capacitor to nRF. |
| Wi-Fi AP channel conflicts with nRF | Channel 108 is chosen to avoid 2.4 GHz Wi-Fi overlap. Both nodes must match. |
