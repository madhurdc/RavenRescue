/*
 * ============================================================
 *  RELAY NODE (Node B)
 *  nRF24L01 Receiver + Duplicate Filter + Hop Incrementer + Forwarder
 * ============================================================
 *  Board: ESP32 Dev Module
 *  Baud:  115200
 *  nRF24L01 Pins: CE=4, CSN=5, SCK=18, MOSI=23, MISO=19
 *
 *  3-Node Chain:
 *    [Access Node A] --nRF--> [THIS: Relay Node B] --nRF--> [Gateway Node C]
 *
 *  This node:
 *    1. Receives chunked packets from the Access Node on pipe "RELAY"
 *    2. Reassembles the full JSON packet
 *    3. Checks for duplicate message IDs (PRD Section 11)
 *    4. Increments the hop count
 *    5. Re-chunks and forwards to the Gateway on pipe "EMRGW"
 *
 *  No Wi-Fi is used — this saves power and avoids 2.4 GHz
 *  interference with the nRF24L01 module.
 * ============================================================
 */

#include <SPI.h>
#include <RF24.h>

// ─── CONFIGURATION ──────────────────────────────────────────
#define CE_PIN   4
#define CSN_PIN  5
RF24 radio(CE_PIN, CSN_PIN);

const byte RX_ADDR[6] = "RELAY";   // Receive from Access Node
const byte TX_ADDR[6] = "EMRGW";   // Forward to Gateway Node

// ─── REASSEMBLY BUFFER ─────────────────────────────────────
char reassemblyBuf[512];
int  expectedChunks = 0;
int  receivedChunks = 0;
unsigned long lastChunkTime = 0;
const unsigned long CHUNK_TIMEOUT = 2000;  // 2s timeout to reset if chunks stall

// ─── DUPLICATE DETECTION ────────────────────────────────────
// Circular buffer of recently seen message IDs (PRD Section 11).
// If a message ID has already been seen, the packet is dropped
// to prevent infinite loops and duplicate dashboard entries.
const int MAX_SEEN = 50;
String seenIds[MAX_SEEN];
int    seenIndex = 0;

// ─── STATISTICS ─────────────────────────────────────────────
unsigned long relayedCount   = 0;
unsigned long duplicateCount = 0;
unsigned long failedCount    = 0;

// ─── DUPLICATE CHECK ────────────────────────────────────────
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

// ─── EXTRACT MESSAGE ID FROM COMPACT JSON ───────────────────
// Packet format: {"id":"A1","src":"NODE_A",...}
String extractMessageId(const String& packet) {
    int idStart = packet.indexOf("\"id\":\"");
    if (idStart < 0) return "";
    idStart += 6;  // skip past "id":"
    int idEnd = packet.indexOf("\"", idStart);
    if (idEnd < 0) return "";
    return packet.substring(idStart, idEnd);
}

// ─── INCREMENT HOP COUNT IN COMPACT JSON ────────────────────
// Finds "hop":N in the JSON and replaces N with N+1.
// Handles multi-digit hop counts correctly.
String incrementHopCount(const String& packet) {
    int hopKeyStart = packet.indexOf("\"hop\":");
    if (hopKeyStart < 0) return packet;  // no hop field — return as-is

    int hopValStart = hopKeyStart + 6;   // skip past "hop":

    // Skip any whitespace after the colon
    while (hopValStart < (int)packet.length() && packet[hopValStart] == ' ') {
        hopValStart++;
    }

    // Find end of the numeric value (next comma or closing brace)
    int hopValEnd = hopValStart;
    while (hopValEnd < (int)packet.length() && packet[hopValEnd] != ',' && packet[hopValEnd] != '}') {
        hopValEnd++;
    }

    int currentHop = packet.substring(hopValStart, hopValEnd).toInt();
    return packet.substring(0, hopValStart) + String(currentHop + 1) + packet.substring(hopValEnd);
}

// ─── SEND CHUNKED PACKET VIA nRF24L01 ──────────────────────
// Same chunking protocol as the Access Node:
//   Byte 0 (header): [chunk_index (4 bits)] [total_chunks (4 bits)]
//   Bytes 1–31:      Payload data
// Each chunk gets up to 3 retries to handle ACK timing issues.
bool sendChunkedPacket(const String& packet) {
    int len = packet.length();
    int totalChunks = (len + 30) / 31;

    Serial.print("[nRF-TX] Forwarding ");
    Serial.print(totalChunks);
    Serial.println(" chunk(s) to gateway...");

    for (int i = 0; i < totalChunks; i++) {
        uint8_t buf[32];
        buf[0] = (i << 4) | (totalChunks & 0x0F);

        int offset = i * 31;
        int chunkLen = min(31, len - offset);
        memcpy(buf + 1, packet.c_str() + offset, chunkLen);

        if (chunkLen < 31) {
            memset(buf + 1 + chunkLen, 0, 31 - chunkLen);
        }

        // Retry each chunk up to 3 times
        bool ok = false;
        for (int attempt = 0; attempt < 3; attempt++) {
            ok = radio.write(buf, 32);
            if (ok) break;
            Serial.print("[nRF-TX] Chunk ");
            Serial.print(i);
            Serial.print(" attempt ");
            Serial.print(attempt + 1);
            Serial.println(" failed, retrying...");
            delay(50);  // Wait before retry
        }

        if (!ok) {
            Serial.print("[nRF-TX] Chunk ");
            Serial.print(i);
            Serial.println(" FAILED after 3 attempts!");
            return false;
        }

        Serial.print("[nRF-TX] Chunk ");
        Serial.print(i);
        Serial.println(" OK");

        if (i < totalChunks - 1) delay(30);  // 30ms gap between chunks
    }

    Serial.println("[nRF-TX] All chunks forwarded.");
    return true;
}

// ─── FORWARD A COMPLETE PACKET ──────────────────────────────
// Switches from RX to TX mode, sends the packet, then switches back.
// IMPORTANT: We must re-open the writing pipe each time because
// startListening() corrupts pipe 0's address (used for Auto-ACK).
void forwardPacket(const String& packet) {
    // Switch to TX mode
    radio.stopListening();
    radio.openWritingPipe(TX_ADDR);   // Re-open EVERY time (pipe 0 fix)
    delay(5);                          // Let the radio settle

    bool sent = sendChunkedPacket(packet);

    if (sent) {
        relayedCount++;
        Serial.print("[RELAY] Forwarded successfully (total: ");
        Serial.print(relayedCount);
        Serial.println(")");
    } else {
        failedCount++;
        Serial.print("[RELAY] Forward FAILED (total failures: ");
        Serial.print(failedCount);
        Serial.println(")");
    }

    // Switch back to RX mode
    radio.openReadingPipe(1, RX_ADDR); // Re-open reading pipe (safety)
    radio.startListening();
}

// ─── SETUP ──────────────────────────────────────────────────
void setup() {
    Serial.begin(115200);
    delay(500);
    Serial.println("\n[RELAY NODE] Starting...");

    if (!radio.begin()) {
        Serial.println("[nRF] ERROR: radio.begin() failed! Check wiring.");
        Serial.println("[nRF] Tip: Add a 10uF capacitor across nRF VCC/GND.");
    } else {
        radio.setPALevel(RF24_PA_LOW);        // Changed to LOW: prevents power brownouts when powered from ESP32 directly
        radio.setDataRate(RF24_1MBPS);
        radio.setChannel(108);                // Must match all other nodes
        radio.setPayloadSize(32);
        radio.setRetries(5, 15);              // 5×250µs delay, 15 retries

        // Set up both pipes: read from Access, write to Gateway
        radio.openReadingPipe(1, RX_ADDR);    // RX: "RELAY" (from Access Node)
        radio.openWritingPipe(TX_ADDR);       // TX: "EMRGW" (to Gateway Node)
        radio.startListening();               // Start in RX mode
        Serial.println("[nRF] Radio initialized — RX mode (RELAY → EMRGW)");
    }

    memset(reassemblyBuf, 0, sizeof(reassemblyBuf));

    Serial.println("[RELAY NODE] Ready. Listening for packets from Access Node...\n");
    Serial.println("─────────────────────────────────────────────");
    Serial.println("  RX pipe: RELAY  (from Access Node A)");
    Serial.println("  TX pipe: EMRGW  (to Gateway Node C)");
    Serial.println("  Duplicate detection: ON (50-slot buffer)");
    Serial.println("  Hop count increment: ON");
    Serial.println("─────────────────────────────────────────────\n");
}

// ─── LOOP ───────────────────────────────────────────────────
void loop() {
    // ── Reset reassembly if chunks stall ──
    if (receivedChunks > 0 && (millis() - lastChunkTime > CHUNK_TIMEOUT)) {
        Serial.println("[RELAY] Chunk timeout — resetting reassembly buffer.");
        memset(reassemblyBuf, 0, sizeof(reassemblyBuf));
        receivedChunks = 0;
        expectedChunks = 0;
    }

    // ── Check for incoming data ──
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

        Serial.print("[nRF-RX] Chunk ");
        Serial.print(chunkIndex);
        Serial.print("/");
        Serial.print(totalChunks - 1);
        Serial.println(" received");

        // ── All chunks received? Process the packet ──
        if (receivedChunks >= expectedChunks && expectedChunks > 0) {
            String packet = String(reassemblyBuf);
            packet.trim();

            Serial.print("[RELAY] Full packet reassembled (");
            Serial.print(packet.length());
            Serial.println(" bytes)");
            Serial.print("[RELAY] Raw: ");
            Serial.println(packet);

            // Extract message ID for duplicate check
            String msgId = extractMessageId(packet);

            if (msgId.length() == 0) {
                Serial.println("[RELAY] WARNING: Could not extract message ID — forwarding anyway");
                packet = incrementHopCount(packet);
                forwardPacket(packet);
            } else if (isDuplicate(msgId)) {
                duplicateCount++;
                Serial.print("[RELAY] Duplicate IGNORED: ");
                Serial.print(msgId);
                Serial.print(" (total duplicates: ");
                Serial.print(duplicateCount);
                Serial.println(")");
            } else {
                markSeen(msgId);
                Serial.print("[RELAY] New message: ");
                Serial.println(msgId);

                // Increment hop count before forwarding
                packet = incrementHopCount(packet);
                Serial.print("[RELAY] After hop increment: ");
                Serial.println(packet);

                // Forward to gateway
                forwardPacket(packet);
            }

            // Reset for next message
            memset(reassemblyBuf, 0, sizeof(reassemblyBuf));
            receivedChunks = 0;
            expectedChunks = 0;
        }
    }
}
