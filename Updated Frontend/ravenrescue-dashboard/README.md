# RavenRescue

## Offline Emergency Communication & Rescue Coordination System

RavenRescue is an emergency communication and rescue coordination system designed to provide SOS communication in situations where conventional cellular or internet communication may be unavailable.

The system combines:

- ESP32-based communication
- nRF24L01 RF mesh networking
- Smartphone SOS interface
- Local gateway communication
- React-based emergency dashboard
- Real-time incident visualization
- Emergency priority classification
- Rescue team coordination

---

## System Architecture

```text
Smartphone
    │
    │ Local Wi-Fi
    ▼
ESP32 Access Node
    │
    │ nRF24L01
    ▼
RF Mesh Network
    │
    ▼
ESP32 Gateway
    │
    │ USB Serial
    ▼
Local Computer
    │
    ├── Node.js
    ├── SQLite
    └── Socket.IO
    │
    ▼
RavenRescue Dashboard
    │
    ├── Incidents
    ├── Emergency Map
    ├── Network
    ├── Teams
    └── Statistics
```
