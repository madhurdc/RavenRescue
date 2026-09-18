# PRD: Offline Emergency Reporting System Using Local Wireless Nodes

## 1. Project Overview

This project is an offline emergency reporting and coordination system designed for situations where mobile networks or internet access are unavailable, overloaded, or unreliable. Citizens connect their smartphones to a nearby emergency node’s local Wi-Fi hotspot, submit a structured SOS form, and the message is forwarded wirelessly through low-cost RF/LoRa-style nodes to a gateway connected to a local command dashboard.

The original architecture follows a phone → embedded node → relay node → gateway → offline dashboard flow.

## 2. Problem Statement

During emergencies such as floods, fires, earthquakes, campus incidents, network outages, or power failures, normal communication systems may fail. People may be unable to report their location, condition, or urgent needs. Existing solutions like WhatsApp, phone calls, and cloud dashboards depend on working internet or cellular networks.

This project provides a local fallback communication system that allows structured emergency reports to reach coordinators without internet.

## 3. Objectives

* Enable emergency reporting without internet or mobile network.
* Allow citizens to use normal smartphones without installing an app.
* Forward emergency messages through local wireless nodes.
* Prioritise critical reports such as medical help or trapped persons.
* Display received reports on a local dashboard.
* Store all reports in a local database.
* Keep hardware simple and low-cost.
* Keep the project mainly software-focused.

## 4. Target Users

* Citizens/students during emergencies
* Campus security teams
* Disaster volunteers
* Local coordinators
* Event management teams
* Housing society or hostel administrators

## 5. Core User Flow

```text
Citizen phone
    ↓
Connects to emergency Wi-Fi hotspot
    ↓
Opens local emergency form
    ↓
Submits structured SOS report
    ↓
Node converts form data into compact packet
    ↓
Packet is sent wirelessly to relay/gateway
    ↓
Gateway forwards packet to laptop backend
    ↓
Dashboard displays emergency report
```

## 6. Prototype Scope

### MVP Scope

Build a 3-node prototype:

```text
Phone → Node A → Relay Node B → Gateway Node C → Laptop Dashboard
```

### Node Roles

**Node A: Citizen Access Node**

* Creates Wi-Fi hotspot
* Hosts emergency form
* Accepts form submission
* Creates emergency packet
* Sends packet wirelessly

**Node B: Relay Node**

* Receives packets
* Checks duplicate message IDs
* Forwards new packets
* Ignores repeated packets

**Node C: Gateway Node**

* Receives final packet
* Sends data to laptop through USB serial
* Backend stores and displays the report

## 7. Hardware Requirements

### Beginner Prototype Hardware

Per node:

* ESP32 development board
* nRF24L01 module for low-cost prototype
  OR integrated ESP32-LoRa board for long-range version
* Jumper wires
* USB cable
* Power through laptop, charger, or power bank
* 10µF/47µF capacitor for nRF24L01 stability
* Optional breadboard

### Hardware Not Included in MVP

* GPS
* Solar panel
* Battery charging circuit
* Sensors
* Motors
* Custom PCB
* Waterproof enclosure
* Streetlight deployment

## 8. Software Requirements

The uploaded project idea already identifies firmware, routing logic, and full-stack dashboard modules as the computational core.

### ESP32 Firmware

* Wi-Fi Access Point mode
* Captive/local emergency webpage
* Emergency form handling
* Packet creation
* Packet encoding
* RF transmission
* RF reception
* Relay forwarding
* Duplicate detection
* Hop count
* Priority handling
* Basic retry logic

### Gateway Software

* Read data from gateway node through serial port
* Decode received packet
* Validate packet fields
* Store emergency report
* Push live update to dashboard

### Backend

Recommended stack:

```text
Node.js + Express + WebSocket + SQLite/PostgreSQL
```

Backend responsibilities:

* Receive gateway messages
* Store reports
* Manage report status
* Track nodes
* Maintain logs
* Serve dashboard APIs
* Push real-time updates

### Frontend Dashboard

Recommended stack:

```text
React + Tailwind + WebSocket
```

Dashboard features:

* Active emergency list
* Priority sorting
* Location/sector display
* Report status tracking
* Node status
* Message logs
* Packet delivery metrics
* Simple campus grid or offline map

## 9. Emergency Form Fields

The citizen form should avoid free-text fields in the MVP.

Fields:

* Emergency type:

  * Medical
  * Fire
  * Trapped
  * Food needed
  * Water needed
  * Shelter needed
  * Other predefined category
* Priority:

  * Low
  * Medium
  * Critical
* People affected:

  * 1–15
* Location:

  * Campus sector/building/floor
* Optional:

  * Elderly/person with disability involved
  * Immediate rescue required

## 10. Packet Structure

Example logical packet:

```json
{
  "messageId": "A1023",
  "sourceNode": "NODE_A",
  "type": "MEDICAL",
  "priority": "CRITICAL",
  "peopleCount": 3,
  "location": "BUILDING_A",
  "hopCount": 0,
  "timestamp": "local_time"
}
```

For advanced implementation, this can be compressed into a compact binary packet.

## 11. Message Forwarding Logic

Each packet must contain:

* Unique message ID
* Source node ID
* Priority
* Hop count
* Expiry time

Relay logic:

```text
If message ID is already seen:
    Ignore message
Else:
    Store message ID
    Forward message
```

This prevents infinite loops and duplicate dashboard entries.

## 12. Core Features

### Must-Have

* Phone connects to ESP32 local Wi-Fi
* Emergency form submission
* RF packet transmission
* Relay forwarding
* Gateway reception
* Backend storage
* Live dashboard update
* Priority sorting
* Duplicate detection
* Local database

### Should-Have

* Request status:

  * Reported
  * Received
  * Acknowledged
  * Resolved
* Packet delivery logs
* Node status
* Basic retry logic
* Simple campus grid map

### Nice-to-Have

* Store-and-forward when relay is unavailable
* Basic encryption
* Offline map tiles
* 4-node rerouting demo
* Admin verification
* Packet compression comparison

## 13. Data Model

### Tables

**nodes**

* node_id
* node_type
* status
* last_seen
* battery_status optional

**emergency_reports**

* report_id
* message_id
* emergency_type
* priority
* people_count
* location
* source_node
* status
* received_at

**message_logs**

* log_id
* message_id
* node_id
* event_type
* timestamp

**delivery_metrics**

* metric_id
* message_id
* hop_count
* latency_ms
* duplicate_count
* delivery_status

## 14. Novelty

The novelty is not the RF module itself. The novelty is the system design:

* Citizens use normal smartphones.
* No app installation is required.
* No internet is required.
* Local ESP32 nodes act as phone-to-radio bridges.
* Emergency reports are structured, not random text.
* Critical reports are prioritised.
* Messages can be forwarded through relay nodes.
* A local dashboard helps coordinators act on reports.
* The RF layer is replaceable: nRF24L01 for prototype, LoRa for long-range deployment.

## 15. Feasibility

The project is feasible for a final-year team if the scope is controlled.

### Recommended Prototype

Use:

```text
ESP32 + nRF24L01
```

for the first working prototype because it is low-cost and beginner-friendly.

For the long-range pitch, mention:

```text
ESP32 + LoRa module
```

as the intended deployment layer.

### Feasibility Rating

* Hardware feasibility: High if kept simple
* Software feasibility: High
* Budget feasibility: High with nRF24L01
* Innovation level: Good if dashboard and protocol are implemented well
* Social impact: Good as an emergency fallback system

## 16. Budget Estimate

### Low-Cost nRF24L01 Prototype

Per node:

* ESP32: ₹300–₹500
* nRF24L01: ₹80–₹150
* Capacitor/wires: ₹50–₹100
* Power through USB/power bank: ₹0–₹300

Estimated per node:

```text
₹400–₹900
```

For 3 nodes:

```text
₹1,200–₹2,700
```

### LoRa Version

Integrated ESP32-LoRa boards may cost more.

Estimated per node:

```text
₹1,500–₹2,500+
```

For the current team, start with nRF24L01 and keep the architecture RF-agnostic.

## 17. Testing Plan

Test the system using measurable metrics:

* Phone-to-node form submission success
* Packet delivery success rate
* Relay forwarding success
* Duplicate packet rejection
* Average delivery latency
* Critical-message priority ordering
* Gateway serial read reliability
* Dashboard real-time update delay
* Relay off/on recovery test

## 18. Success Metrics

The project is successful if:

* A phone can connect to Node A and submit an emergency report.
* The report reaches the gateway through at least one relay.
* The dashboard displays the report in real time.
* Duplicate packets are ignored.
* Critical reports appear above low-priority reports.
* Reports are stored in a local database.
* The system works without internet.

## 19. Risks and Mitigation

| Risk                                    | Mitigation                                                                        |
| --------------------------------------- | --------------------------------------------------------------------------------- |
| Team lacks hardware experience          | Use ESP32 + nRF24L01 first; avoid sensors and soldering                           |
| nRF24L01 has short range                | Use it only for prototype; keep LoRa as deployment layer                          |
| Wiring issues                           | Use simple breadboard setup and test one node at a time                           |
| Project looks like simple wireless chat | Emphasise emergency form, relay logic, dashboard, priority handling, and database |
| LoRa cost too high                      | Build RF-agnostic system and upgrade later if budget allows                       |
| Dashboard depends on internet           | Use local database and local campus grid/map                                      |

## 20. Final Project Statement

This project is an offline emergency reporting and coordination system where citizens use normal smartphones to submit structured SOS reports through nearby ESP32 nodes. The nodes forward compact emergency packets through a local RF mesh to a gateway, which updates a local dashboard for coordinators. The prototype uses low-cost RF modules to validate the software pipeline, while the architecture can later be migrated to LoRa for longer-range deployment.
