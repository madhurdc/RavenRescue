/*
 * ============================================================
 *  ACCESS NODE (Node A)
 *  Wi-Fi AP + Captive Portal + SOS Form + nRF24L01 Transmitter
 * ============================================================
 *  Board: ESP32 Dev Module
 *  Baud:  115200
 *  nRF24L01 Pins: CE=4, CSN=5, SCK=18, MOSI=23, MISO=19
 *
 *  3-Node Chain:
 *    Phone -> [Access Node A] --nRF--> [Relay Node B] --nRF--> [Gateway Node C] --USB--> Backend
 *
 *  This node transmits to the RELAY node, NOT directly to the gateway.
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
const byte TX_ADDR[6] = "RELAY";      // Sends to Relay Node B (NOT directly to gateway)

// ─── GLOBALS ────────────────────────────────────────────────
WebServer  webServer(80);
DNSServer  dnsServer;
uint16_t   messageCounter = 0;

// ─── HTML: EMERGENCY FORM ───────────────────────────────────
// This form will be replaced by the final version later.
// It is fully functional as-is for testing and demos.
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
// Each chunk gets up to 3 retries with increasing delay to handle
// receiver FIFO congestion and ACK timing issues.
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

        // Retry each chunk up to 3 times
        bool ok = false;
        for (int attempt = 0; attempt < 3; attempt++) {
            ok = radio.write(buf, 32);
            if (ok) break;
            Serial.print("[nRF] Chunk ");
            Serial.print(i);
            Serial.print(" attempt ");
            Serial.print(attempt + 1);
            Serial.println(" failed, retrying...");
            delay(50);  // Wait before retry
        }

        if (!ok) {
            Serial.print("[nRF] Chunk ");
            Serial.print(i);
            Serial.println(" FAILED after 3 attempts!");
            return false;
        }

        Serial.print("[nRF] Chunk ");
        Serial.print(i);
        Serial.println(" OK");

        if (i < totalChunks - 1) delay(30);  // 30ms gap between chunks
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

    // Build compact JSON — keys are kept short to minimize nRF24L01 chunks.
    // The backend translates these to full-length keys on receipt.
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

    // Transmit via nRF24L01 to the Relay Node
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
        radio.setPALevel(RF24_PA_LOW);        // Changed to LOW: prevents power brownouts when powered from ESP32 directly
        radio.setDataRate(RF24_1MBPS);        // 1MBPS is reliable
        radio.setChannel(108);                // Channel 108 (avoid Wi-Fi interference)
        radio.setRetries(5, 15);              // 5×250µs delay, 15 retries
        radio.setPayloadSize(32);
        radio.openWritingPipe(TX_ADDR);       // TX to Relay Node ("RELAY")
        radio.stopListening();                // TX mode
        Serial.println("[nRF] Radio initialized — TX mode → RELAY");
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
