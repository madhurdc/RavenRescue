const mockIncidents = [
  {
    id: "RR-1425",

    type: "Medical",
    priority: "critical",
    victims: 2,

    lat: 20.0049,
    lng: 73.7605,
    accuracy: 8,

    location: "East Gate",

    details:
      "Two people require urgent medical assistance near the East Gate. Citizen reports difficulty breathing and possible injury.",

    status: "reported",

    source: "citizen",

    latency: 384,
    hops: 2,
    retries: 0,

    assignedTeam: null,

    received: "12:41:22",
    timestamp: "2026-09-15T12:41:22",
    updatedAt: "2026-09-15T12:41:22",

    version: 1,
  },

  {
    id: "RR-1424",

    type: "Trapped",
    priority: "medium",
    victims: 3,

    lat: 20.0053,
    lng: 73.7611,
    accuracy: 12,

    location: "Science Block",

    details:
      "Three people reported trapped inside the Science Block following structural damage.",

    status: "acknowledged",

    source: "citizen",

    latency: 421,
    hops: 3,
    retries: 1,

    assignedTeam: null,

    received: "12:38:09",
    timestamp: "2026-09-15T12:38:09",
    updatedAt: "2026-09-15T12:39:02",

    version: 1,
  },

  {
    id: "RR-1423",

    type: "Fire",
    priority: "critical",
    victims: 5,

    lat: 20.0041,
    lng: 73.7615,
    accuracy: 6,

    location: "Main Laboratory",

    details:
      "Smoke and fire reported from the main laboratory area. Multiple people may still be inside.",

    status: "dispatched",

    source: "citizen",

    latency: 298,
    hops: 2,
    retries: 0,

    assignedTeam: "Response Team Alpha",

    received: "12:31:44",
    timestamp: "2026-09-15T12:31:44",
    updatedAt: "2026-09-15T12:33:18",

    version: 1,
  },

  {
    id: "RR-1422",

    type: "Shelter",
    priority: "low",
    victims: 1,

    lat: 20.0039,
    lng: 73.7602,
    accuracy: 15,

    location: "North Residential Block",

    details: "Citizen requests assistance locating a safe shelter area.",

    status: "resolved",

    source: "citizen",

    latency: 512,
    hops: 4,
    retries: 2,

    assignedTeam: "Support Team",

    received: "12:21:17",
    timestamp: "2026-09-15T12:21:17",
    updatedAt: "2026-09-15T12:29:41",

    version: 1,
  },

  {
    id: "RR-1421",

    type: "Medical",
    priority: "medium",
    victims: 1,

    lat: 20.0039,
    lng: 73.7599,
    accuracy: 10,

    location: "Parking Area",

    details:
      "One person injured near the parking area and requires medical assistance.",

    status: "pending",

    source: "citizen",

    latency: 346,
    hops: 2,
    retries: 0,

    assignedTeam: null,

    received: "12:17:03",
    timestamp: "2026-09-15T12:17:03",
    updatedAt: "2026-09-15T12:17:03",

    version: 1,
  },
];

export default mockIncidents;
