import { useState, useEffect } from "react";
import StatCard from "../components/dashboard/StatCard";
import ActivityFeed from "../components/dashboard/ActivityFeed";
import EmergencyMap from "../components/map/EmergencyMap";
import { fetchAnalyticsSummary, fetchDeliveryStats } from "../services/api";
import { connectWebSocket } from "../services/websocket";

export default function Dashboard({
  incidents = [],
  selectedIncident,
  onOpenIncident,
  onCloseIncident,
  onGoToIncidents,
  activities = [],
}) {
  const [summary, setSummary] = useState(null);
  const [delivery, setDelivery] = useState(null);

  // Fetch initial REST data & set up live WebSocket listener
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      const summaryRes = await fetchAnalyticsSummary();
      const deliveryRes = await fetchDeliveryStats();

      if (isMounted) {
        if (summaryRes) setSummary(summaryRes);
        if (deliveryRes) setDelivery(deliveryRes);
      }
    }

    loadData();

    const disconnectWS = connectWebSocket((type) => {
      if (!isMounted) return;

      // Re-fetch summary or delivery on events or update local state
      if (type === "INIT" || type === "report:new" || type === "report:updated" || type === "node:updated") {
        loadData();
      }
    });

    return () => {
      isMounted = false;
      disconnectWS();
    };
  }, []);

  // Fallback values calculated from props if backend is offline/loading
  const fallbackCritical = incidents.filter(
    (i) => i.priority === "critical" && i.status !== "resolved"
  ).length;
  const fallbackActive = incidents.filter(
    (i) => i.status !== "resolved"
  ).length;
  const fallbackTotal = incidents.length;
  const fallbackResolved = incidents.filter(
    (i) => i.status === "resolved"
  ).length;
  const fallbackPeople = incidents.reduce(
    (total, i) => total + (i.victims || i.people_count || 1),
    0
  );

  // Formatting final display values
  const totalVal = summary?.totalReports ?? fallbackTotal;
  const activeVal = summary?.totalActive ?? fallbackActive;
  const criticalVal = summary?.totalCriticalActive ?? fallbackCritical;
  const resolvedVal = summary?.totalResolved ?? fallbackResolved;
  const peopleVal = summary?.peopleAffectedActive ?? fallbackPeople;

  const nodesVal = summary?.onlineNodes != null
    ? `${summary.onlineNodes} / ${summary.totalNodes ?? summary.onlineNodes}`
    : "8 / 12";

  const deliveryVal = delivery?.deliverySuccessRate != null
    ? `${Number(delivery.deliverySuccessRate).toFixed(1)}%`
    : "100%";

  const latencyVal = delivery?.avgLatencyMs != null
    ? `${Math.round(delivery.avgLatencyMs)} ms`
    : "384 ms";

  return (
    <main className="flex-1 overflow-y-auto bg-[#070a0f]">
      <div className="p-6 space-y-6">
        {/* =========================================================
            1. KPI SECTION (4x2 RESPONSIVE GRID)
            ========================================================= */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Row 1 */}
          <StatCard
            type="total"
            value={totalVal}
            label="Total Emergencies"
            description="Total emergency reports"
          />

          <StatCard
            type="active"
            value={activeVal}
            label="Active Emergencies"
            description="Currently active incidents"
          />

          <StatCard
            type="critical"
            value={criticalVal}
            label="Critical Active"
            description="High priority emergencies"
          />

          <StatCard
            type="resolved"
            value={resolvedVal}
            label="Resolved"
            description="Closed emergency cases"
          />

          {/* Row 2 */}
          <StatCard
            type="people"
            value={peopleVal}
            label="People Affected"
            description="Across active incidents"
          />

          <StatCard
            type="nodes"
            value={nodesVal}
            label="Online Nodes"
            description="Mesh network status"
          />

          <StatCard
            type="delivery"
            value={deliveryVal}
            label="Packet Delivery"
            description="Mesh transmission rate"
          />

          <StatCard
            type="latency"
            value={latencyVal}
            label="Avg. Network Latency"
            description="Round-trip response"
          />
        </section>

        {/* =========================================================
            2. MAP & 3. ACTIVITY FEED (SPLIT SECTION)
            ========================================================= */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.7fr_1.1fr] gap-5 min-h-[520px]">
          {/* EXISTING MAP */}
          <div className="relative min-h-[480px]">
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
                    <div className="text-[9px] text-gray-400 uppercase tracking-widest">
                      Selected Incident
                    </div>

                    <div className="text-sm font-semibold mt-1 text-white">
                      {selectedIncident.type}
                    </div>
                  </div>

                  <button
                    onClick={onCloseIncident}
                    className="text-gray-400 hover:text-white"
                  >
                    ×
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <Info label="Incident" value={selectedIncident.id} />
                  <Info label="Victims" value={selectedIncident.victims} />
                  <Info
                    label="Latency"
                    value={`${selectedIncident.latency || 0} ms`}
                  />
                  <Info label="Hops" value={selectedIncident.hops || 1} />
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

          {/* EXISTING ACTIVITY FEED */}
          <div
            className="
              bg-[#0d131a]
              border
              border-[#202a35]
              rounded-xl
              p-5
              min-h-[480px]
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
      <div className="text-[8px] text-gray-500 uppercase">{label}</div>
      <div className="text-xs text-gray-300 mt-1">{value}</div>
    </div>
  );
}
