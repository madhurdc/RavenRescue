/*
 * ============================================================
 *  nRF24L01 Hardware/Wiring Test for ESP32
 * ============================================================
 *  This script checks if the ESP32 can successfully communicate
 *  with the nRF24L01 module over SPI. It does NOT require a 
 *  second module to work.
 * 
 *  If successful, it will print out the radio's registers.
 *  If it fails, it means there is a wiring issue or power issue.
 * ============================================================
 */

#include <SPI.h>
#include <RF24.h>
#include <printf.h> // Needed for radio.printDetails()

// ─── WIRING DEFINITIONS ─────────────────────────────────────
// CE and CSN pins match our project's configuration
#define CE_PIN   4
#define CSN_PIN  5

// Standard ESP32 VSPI pins (for reference):
// SCK  = 18
// MISO = 19
// MOSI = 23

RF24 radio(CE_PIN, CSN_PIN);

void setup() {
    Serial.begin(115200);
    while (!Serial) {
        // wait for serial port to connect
    }
    
    // printf_begin() is required for printDetails() to work on ESP32
    printf_begin();
    
    Serial.println("\n\n============================================");
    Serial.println("   nRF24L01 Hardware Connection Test");
    Serial.println("============================================");
    
    // Attempt to initialize the radio
    if (!radio.begin()) {
        Serial.println("\n[ERROR] radio.begin() failed!");
        Serial.println("This means the ESP32 cannot talk to the nRF24L01.");
        Serial.println("\nTroubleshooting Checklist:");
        Serial.println("1. Check SPI wiring (MISO=19, MOSI=23, SCK=18, CE=4, CSN=5).");
        Serial.println("2. Ensure jumper wires are not loose.");
        Serial.println("3. Ensure the module is getting 3.3V, NOT 5V.");
        Serial.println("4. Add a 10uF - 100uF capacitor across the nRF24L01 VCC and GND pins (critical for stable power).");
        while (1) {
            // Halt execution
        }
    }
    
    Serial.println("\n[SUCCESS] radio.begin() passed!");
    Serial.println("The ESP32 is successfully communicating with the nRF24 module.\n");
    
    // Configure some basic settings so we can see them in printDetails()
    radio.setPALevel(RF24_PA_LOW);
    radio.setDataRate(RF24_1MBPS);
    radio.setChannel(108);
    
    // Print out the internal registers of the nRF24L01
    Serial.println("--- Radio Configuration Details ---");
    radio.printDetails();
    Serial.println("-----------------------------------");
    Serial.println("\nIf the details above look normal (not all 0x00 or all 0xFF), your module is wired correctly!");
}

void loop() {
    // Nothing to do in the loop for a simple hardware test
}
