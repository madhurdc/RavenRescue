//import { useState } from "react";

import StatCard from "../components/dashboard/StatCard";
import EmergencyQueue from "../components/dashboard/EmergencyQueue";
import NetworkCard from "../components/dashboard/NetworkCard";
import ActivityFeed from "../components/dashboard/ActivityFeed";
import EmergencyMap from "../components/map/EmergencyMap";

//import incidents from "../data/mockIncidents";

export default function Dashboard({
  incidents,
  selectedIncident,
  onOpenIncident,
  onCloseIncident,
  onGoToIncidents,
  activities,
}) {
  const critical = incidents.filter(
    (incident) => incident.priority === "critical",
  ).length;

  const active = incidents.length;

  const people = incidents.reduce(
    (total, incident) => total + incident.victims,
    0,
  );

  return (
    <main className="flex-1 overflow-y-auto bg-[#070a0f]">
      <div className="p-6 space-y-5">
        {/* STATISTICS */}

        <section className="grid grid-cols-4 gap-4">
          <StatCard
            type="critical"
            value={critical}
            label="Critical Emergencies"
            description="Requires immediate response"
          />

          <StatCard
            type="active"
            value={active}
            label="Active Incidents"
            description="Currently being monitored"
          />

          <StatCard
            type="people"
            value={people}
            label="People At Risk"
            description="Across active incidents"
          />

          <StatCard
            type="resolved"
            value="09"
            label="Resolved Today"
            description="Successfully closed incidents"
          />
        </section>

        {/* MAP + QUEUE */}

        <section className="grid grid-cols-[1.7fr_0.8fr] gap-5 h-[520px]">
          {/* MAP */}

          <div className="relative min-h-0">
            <EmergencyMap incidents={incidents} />

            {/* Selected incident overlay */}

            {selectedIncident && (
              <div
                className="
                absolute
                left-4
                bottom-4
                z-[1001]
                w-[330px]
                bg-[#0b1016]/95
                backdrop-blur-xl
                border
                border-[#303b48]
                rounded-xl
                p-4
                shadow-2xl
              "
              >
                <div className="flex justify-between">
                  <div>
                    <div className="text-[9px] text-gray-600 uppercase tracking-widest">
                      Selected Incident
                    </div>

                    <div className="text-sm font-semibold mt-1">
                      {selectedIncident.type}
                    </div>
                  </div>

                  <button
                    onClick={onCloseIncident}
                    className="text-gray-600 hover:text-white"
                  >
                    ×
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <Info label="Incident" value={selectedIncident.id} />

                  <Info label="Victims" value={selectedIncident.victims} />

                  <Info
                    label="Latency"
                    value={`${selectedIncident.latency} ms`}
                  />

                  <Info label="Hops" value={selectedIncident.hops} />
                </div>

                <button
                  onClick={() => {
                    onOpenIncident(selectedIncident);
                    onGoToIncidents();
                  }}
                  className="
                    w-full
                    mt-4
                    py-2.5
                    rounded-lg
                    bg-red-500
                    hover:bg-red-400
                    text-white
                    text-xs
                    font-semibold
                    transition
                  "
                >
                  OPEN INCIDENT
                </button>
              </div>
            )}
          </div>

          {/* QUEUE */}

          <div
            className="
            bg-[#0b1016]
            border
            border-[#202a35]
            rounded-xl
            p-4
            min-h-0
          "
          >
            <EmergencyQueue incidents={incidents} onSelect={onOpenIncident} />
          </div>
        </section>

        {/* NETWORK */}

        {/* NETWORK */}

        <section>
          <div className="text-sm font-semibold mb-3">Network Intelligence</div>

          <div className="overflow-x-auto pb-1">
            <div className="grid grid-cols-4 gap-4 min-w-[760px]">
              <NetworkCard type="gateway" />
              <NetworkCard type="mesh" />
              <NetworkCard type="serial" />
              <NetworkCard type="database" />
            </div>
          </div>
        </section>

        {/* LOWER INFORMATION */}

        <section className="grid grid-cols-[1.5fr_1fr] gap-5">
          {/* Latency */}

          <div
            className="
            rounded-xl
            border
            border-[#202a35]
            bg-[#0d131a]
            p-5
          "
          >
            <div className="flex justify-between">
              <div>
                <div className="text-sm font-semibold">Network Performance</div>

                <div className="text-[10px] text-gray-600 mt-1">
                  Local mesh communication
                </div>
              </div>

              <div className="text-right">
                <div className="text-2xl font-bold">
                  384
                  <span className="text-xs text-gray-600 ml-1">ms</span>
                </div>

                <div className="text-[9px] text-green-400">AVG LATENCY</div>
              </div>
            </div>

            <div className="mt-6 h-[120px] flex items-end gap-2">
              {[45, 60, 35, 72, 48, 80, 55, 68, 40, 62, 50, 75, 58, 66].map(
                (height, index) => (
                  <div
                    key={index}
                    className="flex-1 rounded-t bg-green-500/30 hover:bg-green-500/60 transition"
                    style={{ height: `${height}%` }}
                  />
                ),
              )}
            </div>

            <div className="flex justify-between text-[8px] text-gray-700 mt-2">
              <span>12:00</span>
              <span>12:15</span>
              <span>12:30</span>
              <span>12:45</span>
            </div>
          </div>

          {/* Activity */}

          <div
            className="
            rounded-xl
            border
            border-[#202a35]
            bg-[#0d131a]
            p-5
          "
          >
            <ActivityFeed activities={activities} />
          </div>
        </section>
      </div>
    </main>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <div className="text-[8px] text-gray-600 uppercase">{label}</div>

      <div className="text-xs text-gray-300 mt-1">{value}</div>
    </div>
  );
}
