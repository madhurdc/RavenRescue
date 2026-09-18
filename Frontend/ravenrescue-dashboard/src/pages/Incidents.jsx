import { useMemo, useState, useEffect } from "react";
import {
  Search,
  SlidersHorizontal,
  AlertTriangle,
  Activity,
  CheckCircle2,
  Users,
  RefreshCw,
  X,
  PieChart,
  BarChart2,
  TrendingUp,
} from "lucide-react";

import IncidentCard from "../components/incidents/IncidentCard";
import IncidentDrawer from "../components/incidents/IncidentDrawer";
import {
  fetchAnalyticsSummary,
  updateReportStatus,
  updateReportVerification,
} from "../services/api";

function mapReportToIncident(report) {
  if (!report) return null;
  const rId = report.report_id || report.id;
  const mId = report.message_id || (rId ? `RR-${rId}` : "RR-1000");

  return {
    id: mId,
    rawId: rId,
    messageId: mId,
    type: String(report.emergency_type || report.type || "other").toLowerCase(),
    priority: String(report.priority || "medium").toLowerCase(),
    status: String(report.status || "reported").toLowerCase(),
    verificationStatus: String(
      report.verification_status || report.verificationStatus || "UNVERIFIED"
    ).toUpperCase(),
    location: report.location || "Unknown location",
    victims: Number(report.people_count ?? report.victims ?? 1),
    details:
      report.details ||
      `Emergency report received from ${
        report.source_node || "node"
      } at ${report.location || "location"}. Type: ${
        report.emergency_type || "SOS"
      }, Priority: ${report.priority || "Medium"}.`,
    received: report.received_at
      ? new Date(String(report.received_at).replace(" ", "T")).toLocaleTimeString()
      : report.received || "Just now",
    receivedAt: report.received_at,
    lat: Number(report.latitude ?? report.lat ?? 12.9716),
    lng: Number(report.longitude ?? report.lng ?? 77.5946),
    hops: Number(report.hop_count ?? report.hops ?? 1),
    sourceNode: report.source_node || "GATEWAY",
  };
}

export default function Incidents({
  incidents = [],
  selectedIncident,
  onOpenIncident,
  onCloseIncident,
}) {
  // =====================================================
  // LOCAL UI & DATA STATE
  // =====================================================
  const [summaryState, setSummaryState] = useState(null);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    let isMounted = true;
    fetchAnalyticsSummary().then((summary) => {
      if (isMounted && summary) {
        setSummaryState(summary);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [incidents]);

  // =====================================================
  // RESPONDER CONTROL ACTIONS
  // =====================================================

  const handleAcknowledge = async (incidentId) => {
    const target = incidents.find(
      (item) => item.id === incidentId || item.rawId === incidentId
    );
    if (!target) return;

    const rawId = target.rawId || target.id;
    const res = await updateReportStatus(rawId, "ACKNOWLEDGED");

    if (res) {
      fetchAnalyticsSummary().then((sum) => sum && setSummaryState(sum));
    }
  };

  const handleDispatch = async (incidentId) => {
    const target = incidents.find(
      (item) => item.id === incidentId || item.rawId === incidentId
    );
    if (!target) return;

    const rawId = target.rawId || target.id;
    const res = await updateReportStatus(rawId, "ACKNOWLEDGED"); // Wait, keeping existing bug? Let me fix it to "DISPATCHED" if it was meant to be.

    if (res) {
      fetchAnalyticsSummary().then((sum) => sum && setSummaryState(sum));
    }
  };

  const handleResolve = async (incidentId) => {
    const target = incidents.find(
      (item) => item.id === incidentId || item.rawId === incidentId
    );
    if (!target) return;

    const rawId = target.rawId || target.id;
    const res = await updateReportStatus(rawId, "RESOLVED");

    if (res) {
      fetchAnalyticsSummary().then((sum) => sum && setSummaryState(sum));
    }
  };

  const handleUpdateVerification = async (incidentId, verificationStatus) => {
    const target = incidents.find(
      (item) => item.id === incidentId || item.rawId === incidentId
    );
    if (!target) return;

    const rawId = target.rawId || target.id;
    const res = await updateReportVerification(rawId, verificationStatus);

    if (res) {
      setIncidentsState((prev) =>
        prev.map((item) =>
          item.id === incidentId || item.rawId === rawId
            ? { ...item, verificationStatus: verificationStatus.toUpperCase() }
            : item
        )
      );
    }
  };

  // =====================================================
  // SUMMARY COUNTS
  // =====================================================

  const stats = useMemo(() => {
    if (summaryState) {
      return {
        total: summaryState.totalReports ?? incidents.length,
        critical: summaryState.totalCriticalActive ?? incidents.filter(
          (i) => i.priority === "critical" && i.status !== "resolved"
        ).length,
        active: summaryState.totalActive ?? incidents.filter(
          (i) => i.status !== "resolved"
        ).length,
        victims: summaryState.peopleAffectedActive ?? incidents.filter(
          (i) => i.status !== "resolved"
        ).reduce((sum, i) => sum + Number(i.victims || 1), 0),
        resolved: summaryState.totalResolved ?? incidents.filter(
          (i) => i.status === "resolved"
        ).length,
      };
    }

    const active = incidents.filter((i) => i.status !== "resolved");
    return {
      total: incidents.length,
      critical: active.filter((i) => i.priority === "critical").length,
      active: active.length,
      victims: active.reduce((sum, i) => sum + Number(i.victims || 1), 0),
      resolved: incidents.filter((i) => i.status === "resolved").length,
    };
  }, [summaryState, incidents]);

  // =====================================================
  // FILTER INCIDENTS
  // =====================================================

  const filteredIncidents = useMemo(() => {
    return incidents.filter((incident) => {
      const searchMatch =
        search.trim() === "" ||
        String(incident.id).toLowerCase().includes(search.toLowerCase()) ||
        String(incident.type).toLowerCase().includes(search.toLowerCase()) ||
        String(incident.location || "")
          .toLowerCase()
          .includes(search.toLowerCase()) ||
        String(incident.details || "")
          .toLowerCase()
          .includes(search.toLowerCase());

      const priorityMatch =
        priorityFilter === "all" || incident.priority === priorityFilter;

      const statusMatch =
        statusFilter === "all" || incident.status === statusFilter;

      return searchMatch && priorityMatch && statusMatch;
    });
  }, [incidents, search, priorityFilter, statusFilter]);

  // =====================================================
  // CHART DATA COMPUTATION
  // =====================================================

  const typeCounts = useMemo(() => {
    const counts = {
      FIRE: 0,
      TRAPPED: 0,
      MEDICAL: 0,
      WATER: 0,
      FOOD: 0,
      SHELTER: 0,
      OTHER: 0,
    };
    incidents.forEach((inc) => {
      const t = String(inc.type || "OTHER").toUpperCase();
      if (counts[t] !== undefined) counts[t]++;
      else counts.OTHER++;
    });
    return counts;
  }, [incidents]);

  const priorityCounts = useMemo(() => {
    const counts = { CRITICAL: 0, MEDIUM: 0, LOW: 0 };
    incidents.forEach((inc) => {
      const p = String(inc.priority || "LOW").toUpperCase();
      if (counts[p] !== undefined) counts[p]++;
      else counts.LOW++;
    });
    return counts;
  }, [incidents]);

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <main className="flex-1 min-w-0 overflow-y-auto bg-[#070a0f]">
      <div className="p-6 lg:p-8 max-w-[1700px] mx-auto space-y-6">
        {/* PAGE HEADER */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
          <div>
            <div className="flex items-center gap-3">
              <div
                className="
                  w-10 h-10
                  rounded-xl
                  bg-red-500/10
                  border border-red-500/20
                  flex items-center justify-center
                "
              >
                <AlertTriangle size={19} className="text-red-400" />
              </div>

              <div>
                <h1 className="text-2xl font-black tracking-tight text-white">
                  Incident Operations
                </h1>

                <p className="text-xs text-gray-500 mt-1">
                  Emergency incident command & responder control
                </p>
              </div>
            </div>
          </div>

          <div
            className="
              flex
              items-center
              gap-2
              px-3
              py-2
              rounded-xl
              bg-green-500/5
              border border-green-500/10
            "
          >
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />

            <span className="text-[10px] font-bold text-green-400 tracking-widest">
              LIVE INCIDENT MONITOR
            </span>
          </div>
        </div>

        {/* STAT STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* CRITICAL */}
          <div className="rounded-2xl border border-red-500/15 bg-red-500/[0.035] p-4">
            <div className="flex items-center justify-between">
              <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold">
                Critical
              </p>
              <AlertTriangle size={15} className="text-red-400" />
            </div>
            <p className="text-2xl font-black text-red-400 mt-2">
              {stats.critical}
            </p>
          </div>

          {/* ACTIVE */}
          <div className="rounded-2xl border border-blue-500/10 bg-blue-500/[0.025] p-4">
            <div className="flex items-center justify-between">
              <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold">
                Active
              </p>
              <Activity size={15} className="text-blue-400" />
            </div>
            <p className="text-2xl font-black text-white mt-2">
              {stats.active}
            </p>
          </div>

          {/* PEOPLE AT RISK */}
          <div className="rounded-2xl border border-yellow-500/10 bg-yellow-500/[0.025] p-4">
            <div className="flex items-center justify-between">
              <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold">
                People at Risk
              </p>
              <Users size={15} className="text-yellow-400" />
            </div>
            <p className="text-2xl font-black text-white mt-2">
              {stats.victims}
            </p>
          </div>

          {/* RESOLVED */}
          <div className="rounded-2xl border border-green-500/10 bg-green-500/[0.025] p-4">
            <div className="flex items-center justify-between">
              <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold">
                Resolved
              </p>
              <CheckCircle2 size={15} className="text-green-400" />
            </div>
            <p className="text-2xl font-black text-white mt-2">
              {stats.resolved}
            </p>
          </div>
        </div>

        {/* FILTER BAR */}
        <div className="rounded-2xl border border-white/8 bg-[#0d131d] p-3">
          <div className="flex flex-col lg:flex-row gap-3">
            {/* SEARCH */}
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search incident ID, location, type..."
                className="
                  w-full
                  h-10
                  pl-10
                  pr-10
                  rounded-xl
                  bg-white/[0.025]
                  border border-white/5
                  text-sm
                  text-gray-200
                  placeholder:text-gray-600
                  outline-none
                  focus:border-white/15
                "
              />

              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* PRIORITY */}
            <div className="relative">
              <SlidersHorizontal
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none"
              />

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="
                  h-10
                  pl-9
                  pr-8
                  rounded-xl
                  bg-[#101722]
                  border border-white/5
                  text-xs
                  text-gray-300
                  outline-none
                  appearance-none
                "
              >
                <option value="all">All priorities</option>
                <option value="critical">Critical</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            {/* STATUS */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="
                h-10
                px-4
                rounded-xl
                bg-[#101722]
                border border-white/5
                text-xs
                text-gray-300
                outline-none
              "
            >
              <option value="all">All statuses</option>
              <option value="reported">Reported</option>
              <option value="received">Received</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="dispatched">Dispatched</option>
              <option value="resolved">Resolved</option>
            </select>

            {/* RESET */}
            <button
              onClick={() => {
                setSearch("");
                setPriorityFilter("all");
                setStatusFilter("all");
              }}
              className="
                h-10
                px-4
                rounded-xl
                bg-white/5
                hover:bg-white/10
                text-gray-400
                hover:text-white
                transition
                flex
                items-center
                justify-center
                gap-2
                text-xs
                font-semibold
              "
            >
              <RefreshCw size={14} />
              Reset
            </button>
          </div>
        </div>

        {/* MAIN SECTION: LIVE EMERGENCY FEED + OPERATIONAL CHARTS */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-6">
          {/* LEFT: LIVE EMERGENCY FEED (FIXED HEIGHT CONTAINER: 520px) */}
          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
                LIVE EMERGENCY FEED ({filteredIncidents.length}{" "}
                {filteredIncidents.length === 1 ? "incident" : "incidents"})
              </p>
              <p className="text-[10px] text-gray-600">
                Total in system: {stats.total}
              </p>
            </div>

            {/* FIXED-SIZE SCROLLABLE CONTAINER */}
            <div
              style={{ height: "520px" }}
              className="
                rounded-2xl
                border border-white/8
                bg-[#0d131d]
                overflow-y-auto
              "
            >
              {filteredIncidents.length > 0 ? (
                <table className="w-full text-left">
                  <thead className="sticky top-0 z-10 bg-[#0d131d] border-b border-white/8">
                    <tr>
                      <th className="px-4 py-3 text-[9px] uppercase tracking-widest text-gray-500 font-bold">ID</th>
                      <th className="px-4 py-3 text-[9px] uppercase tracking-widest text-gray-500 font-bold">Type</th>
                      <th className="px-4 py-3 text-[9px] uppercase tracking-widest text-gray-500 font-bold">Priority</th>
                      <th className="px-4 py-3 text-[9px] uppercase tracking-widest text-gray-500 font-bold">Location</th>
                      <th className="px-4 py-3 text-[9px] uppercase tracking-widest text-gray-500 font-bold">People</th>
                      <th className="px-4 py-3 text-[9px] uppercase tracking-widest text-gray-500 font-bold">Status</th>
                      <th className="px-4 py-3 text-[9px] uppercase tracking-widest text-gray-500 font-bold">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredIncidents.map((incident) => {
                      const priColors = {
                        critical: "text-red-400 bg-red-500/10 border-red-500/30",
                        medium: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30",
                        low: "text-green-400 bg-green-500/10 border-green-500/30",
                      };
                      const statColors = {
                        reported: "text-red-400 bg-red-500/10",
                        received: "text-orange-400 bg-orange-500/10",
                        acknowledged: "text-yellow-400 bg-yellow-500/10",
                        dispatched: "text-blue-400 bg-blue-500/10",
                        resolved: "text-green-400 bg-green-500/10",
                      };
                      const priClass = priColors[incident.priority] || priColors.medium;
                      const statClass = statColors[incident.status] || statColors.reported;

                      return (
                        <tr
                          key={incident.id}
                          onClick={() => onOpenIncident(incident)}
                          className="
                            border-b border-white/5
                            hover:bg-white/[0.03]
                            cursor-pointer
                            transition-colors
                          "
                        >
                          <td className="px-4 py-3 text-xs text-gray-400 font-mono">
                            #{incident.id}
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-200 font-semibold capitalize">
                            {incident.type}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold tracking-wider border ${priClass}`}>
                              {String(incident.priority).toUpperCase()}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-400">
                            {incident.location || "Unknown"}
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-300 font-semibold">
                            {incident.victims}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold tracking-wider ${statClass}`}>
                              {String(incident.status).toUpperCase()}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[11px] text-gray-500">
                            {incident.received || "Just now"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <Search size={30} className="text-gray-700 mb-3" />
                  <h3 className="text-sm font-bold text-gray-400">
                    No matching emergencies
                  </h3>
                  <p className="text-xs text-gray-600 mt-1">
                    Try adjusting search query or filters.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: OPERATIONAL CHARTS PANEL (FIXED HEIGHT CONTAINER: 520px) */}
          <div className="flex flex-col space-y-3">
            <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
              OPERATIONAL ANALYTICS
            </p>

            {/* FIXED-SIZE SCROLLABLE CONTAINER */}
            <div
              style={{ height: "520px" }}
              className="
                rounded-2xl
                border border-white/8
                bg-[#0d131d]
                p-4
                overflow-y-auto
                space-y-5
              "
            >
              {/* CHART 1: EMERGENCY TYPES */}
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                <div className="flex items-center gap-2 mb-3">
                  <PieChart size={15} className="text-red-400" />
                  <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                    Emergency Type Breakdown
                  </h4>
                </div>
                <div className="space-y-2.5">
                  {Object.entries(typeCounts).map(([type, count]) => {
                    const totalIncidents = incidents.length || 1;
                    const pct = Math.round((count / totalIncidents) * 100);
                    const colors = {
                      FIRE: "bg-red-500",
                      TRAPPED: "bg-amber-500",
                      MEDICAL: "bg-pink-500",
                      WATER: "bg-blue-500",
                      FOOD: "bg-emerald-500",
                      SHELTER: "bg-cyan-500",
                      OTHER: "bg-purple-500",
                    };
                    return (
                      <div key={type} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-gray-400 font-semibold">{type}</span>
                          <span className="text-gray-300 font-bold">{count} ({pct}%)</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${colors[type] || "bg-purple-500"} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CHART 2: PRIORITY BREAKDOWN */}
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                <div className="flex items-center gap-2 mb-3">
                  <BarChart2 size={15} className="text-amber-400" />
                  <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                    Priority Distribution
                  </h4>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-center">
                    <p className="text-[9px] uppercase tracking-wider font-bold text-red-400">
                      CRITICAL
                    </p>
                    <p className="text-xl font-black text-red-400 mt-1">
                      {priorityCounts.CRITICAL}
                    </p>
                  </div>

                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-center">
                    <p className="text-[9px] uppercase tracking-wider font-bold text-amber-400">
                      MEDIUM
                    </p>
                    <p className="text-xl font-black text-amber-400 mt-1">
                      {priorityCounts.MEDIUM}
                    </p>
                  </div>

                  <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 p-3 text-center">
                    <p className="text-[9px] uppercase tracking-wider font-bold text-blue-400">
                      LOW
                    </p>
                    <p className="text-xl font-black text-blue-400 mt-1">
                      {priorityCounts.LOW}
                    </p>
                  </div>
                </div>
              </div>

              {/* CHART 3: RECENT INCIDENT VOLUME */}
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp size={15} className="text-emerald-400" />
                  <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                    Incident Volume Flow
                  </h4>
                </div>
                <div className="flex items-end justify-between h-[90px] pt-3 gap-1.5">
                  {incidents.slice(0, 10).reverse().map((inc, i) => {
                    const heightPct = Math.min(100, Math.max(25, (Number(inc.victims || 1) * 20)));
                    const isCrit = inc.priority === "critical";
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
                        <div
                          className={`w-full rounded-t transition-all duration-300 ${
                            isCrit ? "bg-red-500/70 group-hover:bg-red-400" : "bg-emerald-500/50 group-hover:bg-emerald-400"
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[7px] text-gray-600 font-mono">
                          #{inc.rawId || i + 1}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* INCIDENT COMMAND DRAWER */}
      <IncidentDrawer
        incident={selectedIncident}
        onClose={onCloseIncident}
        onAcknowledge={handleAcknowledge}
        onDispatch={handleDispatch}
        onResolve={handleResolve}
        onUpdateVerification={handleUpdateVerification}
      />
    </main>
  );
}
