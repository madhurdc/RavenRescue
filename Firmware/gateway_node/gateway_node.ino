/*
 * ============================================================
 *  GATEWAY NODE (Node C)
 *  nRF24L01 Receiver + Duplicate Filter + USB Serial Forwarder
 * ============================================================
 *  Board: ESP32 Dev Module
 *  Baud:  115200
 *  nRF24L01 Pins: CE=4, CSN=5, SCK=18, MOSI=23, MISO=19
 *
 *  3-Node Chain:
 *    [Access Node A] --nRF--> [Relay Node B] --nRF--> [THIS: Gateway Node C] --USB--> Backend
 *
 *  This node:
 *    1. Receives chunked packets from the Relay Node on pipe "EMRGW"
 *    2. Reassembles the full JSON packet
 *    3. Checks for duplicate message IDs (PRD Section 11)
 *    4. Outputs the packet over USB Serial with "SOS:" prefix
 *
 *  The backend's serialListener.js reads lines starting with "SOS:"
 *  and translates the compact JSON keys to full-length keys.
 * ============================================================
 */

#include <SPI.h>
#include <RF24.h>

// ─── CONFIGURATION ──────────────────────────────────────────
#define CE_PIN   4
#define CSN_PIN  5
RF24 radio(CE_PIN, CSN_PIN);
const byte RX_ADDR[6] = "EMRGW";   // Receive from Relay Node

// ─── REASSEMBLY BUFFER ─────────────────────────────────────
// Max reassembled message: 15 chunks × 31 bytes = 465 bytes (more than enough)
char reassemblyBuf[512];
int  expectedChunks = 0;
int  receivedChunks = 0;
unsigned long lastChunkTime = 0;
const unsigned long CHUNK_TIMEOUT = 2000;  // 2s timeout to reset if chunks stall

// ─── DUPLICATE DETECTION ────────────────────────────────────
// Circular buffer of recently seen message IDs (PRD Section 11).
// Even though the Relay Node also deduplicates, the Gateway keeps
// its own buffer as a second line of defense.
const int MAX_SEEN = 50;
String seenIds[MAX_SEEN];
int    seenIndex = 0;

// ─── STATISTICS ─────────────────────────────────────────────
unsigned long deliveredCount = 0;
unsigned long duplicateCount = 0;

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

// ─── PROCESS COMPLETE PACKET ────────────────────────────────
void processPacket(const String& packet) {
    // Extract message ID for duplicate check
    String msgId = extractMessageId(packet);

    if (msgId.length() == 0) {
        Serial.println("[GATEWAY] WARNING: Could not extract message ID — forwarding anyway");
        Serial.print("SOS:");
        Serial.println(packet);
        deliveredCount++;
        return;
    }

    if (isDuplicate(msgId)) {
        duplicateCount++;
        Serial.print("[GATEWAY] Duplicate IGNORED: ");
        Serial.print(msgId);
        Serial.print(" (total duplicates: ");
        Serial.print(duplicateCount);
        Serial.println(")");
        return;
    }

    markSeen(msgId);
    deliveredCount++;

    // Forward to laptop via Serial — the backend's serialListener.js
    // reads lines starting with "SOS:" and translates compact keys.
    Serial.print("SOS:");
    Serial.println(packet);

    Serial.print("[GATEWAY] Delivered message ");
    Serial.print(msgId);
    Serial.print(" (total delivered: ");
    Serial.print(deliveredCount);
    Serial.println(")");
}

// ─── SETUP ──────────────────────────────────────────────────
void setup() {
    Serial.begin(115200);
    delay(500);
    Serial.println("\n[GATEWAY NODE] Starting...");

    if (!radio.begin()) {
        Serial.println("[nRF] ERROR: radio.begin() failed! Check wiring.");
        Serial.println("[nRF] Tip: Add a 10uF capacitor across nRF VCC/GND.");
    } else {
        radio.setPALevel(RF24_PA_LOW);        // Changed to LOW: prevents power brownouts when powered from ESP32 directly
        radio.setDataRate(RF24_1MBPS);
        radio.setChannel(108);                // Must match all other nodes
        radio.setPayloadSize(32);
        radio.openReadingPipe(1, RX_ADDR);    // RX: "EMRGW" (from Relay Node)
        radio.startListening();               // RX mode
        Serial.println("[nRF] Radio initialized — RX mode (EMRGW)");
    }

    memset(reassemblyBuf, 0, sizeof(reassemblyBuf));

    Serial.println("[GATEWAY NODE] Ready. Listening for packets from Relay Node...\n");
    Serial.println("─────────────────────────────────────────────");
    Serial.println("  RX pipe: EMRGW  (from Relay Node B)");
    Serial.println("  Output:  SOS:{json}  (to Backend via USB)");
    Serial.println("  Duplicate detection: ON (50-slot buffer)");
    Serial.println("─────────────────────────────────────────────\n");
}

// ─── LOOP ───────────────────────────────────────────────────
void loop() {
    // ── Reset reassembly if chunks stall ──
    if (receivedChunks > 0 && (millis() - lastChunkTime > CHUNK_TIMEOUT)) {
        Serial.println("[GATEWAY] Chunk timeout — resetting reassembly buffer.");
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
