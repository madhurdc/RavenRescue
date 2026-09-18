import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";

import L from "leaflet";

import "leaflet/dist/leaflet.css";

function createEmergencyIcon(priority) {
  const colors = {
    critical: "#ef4444",
    medium: "#facc15",
    low: "#22c55e",
  };

  const color = colors[priority];

  const pulse = priority === "critical" ? "critical-pulse" : "";

  return L.divIcon({
    className: "raven-marker",

    html: `
      <div style="
        position:relative;
        width:28px;
        height:28px;
        display:flex;
        align-items:center;
        justify-content:center;
      ">

        ${
          priority === "critical"
            ? `
              <div
                class="${pulse}"
                style="
                  position:absolute;
                  width:28px;
                  height:28px;
                  border-radius:50%;
                  background:${color};
                  opacity:0.25;
                "
              ></div>
            `
            : ""
        }

        <div style="
          position:relative;
          width:12px;
          height:12px;
          border-radius:50%;
          background:${color};
          border:2px solid white;
          box-shadow:0 0 12px ${color};
        "></div>

      </div>
    `,

    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/* Custom horizontal zoom controls */

function CustomZoomControls() {
  const map = useMap();

  const zoomIn = () => {
    map.zoomIn();
  };

  const zoomOut = () => {
    map.zoomOut();
  };

  return (
    <div className="absolute bottom-6 right-3 z-[1000] flex items-center overflow-hidden rounded-lg border border-[#28323d]/70 bg-[#0b1016]/60 backdrop-blur-sm shadow-lg">
      <button
        type="button"
        onClick={zoomIn}
        className="flex h-9 w-10 items-center justify-center text-xl font-light text-gray-200 transition hover:bg-white/10 hover:text-white active:bg-white/15"
        aria-label="Zoom in"
      >
        +
      </button>

      <div className="h-5 w-px bg-[#28323d]/70" />

      <button
        type="button"
        onClick={zoomOut}
        className="flex h-9 w-10 items-center justify-center text-xl font-light text-gray-200 transition hover:bg-white/10 hover:text-white active:bg-white/15"
        aria-label="Zoom out"
      >
        −
      </button>
    </div>
  );
}

export default function EmergencyMap({ incidents }) {
  const center = [20.0125, 73.79];

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-[#202a35]">
      <MapContainer
        center={center}
        zoom={15}
        minZoom={12}
        //maxZoom={17}
        maxZoom={20}
        zoomControl={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          //url="/offline_tiles/{z}/{x}/{y}.png"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          minZoom={12}
          //maxZoom={17}
          maxZoom={20}
        />

        <CustomZoomControls />

        {incidents
          .filter((incident) => incident.status !== "resolved")
          .map((incident) => (
            <Marker
              key={incident.id}
              position={[incident.lat, incident.lng]}
              icon={createEmergencyIcon(incident.priority)}
            >
              <Popup>
                <div className="min-w-[180px]">
                  <div className="flex items-center justify-between">
                    <strong>{incident.id}</strong>

                    <span className="text-xs uppercase">
                      {incident.priority}
                    </span>
                  </div>

                  <div className="mt-2 text-sm">{incident.type} emergency</div>

                  <div className="mt-1 text-xs text-gray-400">
                    {incident.location}
                  </div>

                  <div className="mt-2 text-xs">
                    Victims: {incident.victims}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>

      {/* Offline map indicator */}

      <div className="absolute top-3 right-3 z-[1000] pointer-events-none">
        <div className="px-3 py-2 rounded-lg bg-[#0b1016]/60 border border-[#28323d]/70 backdrop-blur-sm shadow-lg">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.6)]" />

            <span className="text-[10px] font-semibold text-gray-200">
              ONLINE MAP
            </span>
          </div>

          <div className="text-[9px] text-gray-400 mt-1">
            Local operational area
          </div>
        </div>
      </div>

      {/* Legend */}

      <div className="absolute bottom-4 left-4 z-[1000]">
        <div className="flex items-center gap-4 px-3 py-2 rounded-lg bg-[#0b1016]/90 border border-[#28323d] backdrop-blur-md">
          <Legend color="bg-red-500" label="Critical" />

          <Legend color="bg-yellow-400" label="Medium" />

          <Legend color="bg-green-500" label="Low" />
        </div>
      </div>
    </div>
  );
}

function Legend({ color, label }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${color}`} />

      <span className="text-[9px] text-gray-500">{label}</span>
    </div>
  );
}
