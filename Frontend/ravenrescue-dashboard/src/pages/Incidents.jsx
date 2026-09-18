import { useMemo, useState } from "react";

import {
  Search,
  SlidersHorizontal,
  AlertTriangle,
  Activity,
  CheckCircle2,
  Users,
  RefreshCw,
  X,
} from "lucide-react";

import IncidentCard from "../components/incidents/IncidentCard";
import IncidentDrawer from "../components/incidents/IncidentDrawer";

function Incidents({
  incidents,
  selectedIncident,
  onOpenIncident,
  onCloseIncident,
  onAcknowledge,
  onDispatch,
  onResolve,
}) {
  // =====================================================
  // LOCAL UI STATE
  // =====================================================

  const [search, setSearch] = useState("");

  const [priorityFilter, setPriorityFilter] = useState("all");

  const [statusFilter, setStatusFilter] = useState("all");

  // =====================================================
  // COUNTS
  // =====================================================

  const stats = useMemo(() => {
    const active = incidents.filter(
      (incident) => incident.status !== "resolved",
    );

    return {
      total: incidents.length,

      critical: active.filter((incident) => incident.priority === "critical")
        .length,

      active: active.length,

      victims: active.reduce(
        (sum, incident) => sum + Number(incident.victims || 0),
        0,
      ),

      resolved: incidents.filter((incident) => incident.status === "resolved")
        .length,
    };
  }, [incidents]);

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
  // RENDER
  // =====================================================

  return (
    <main className="flex-1 min-w-0 overflow-y-auto bg-[#070a0f]">
      <div className="p-6 lg:p-8 max-w-[1700px] mx-auto">
        {/* PAGE HEADER */}

        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5 mb-7">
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
                  Incidents
                </h1>

                <p className="text-xs text-gray-500 mt-1">
                  Emergency incident command & response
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

        <div
          className="
          grid
          grid-cols-2
          lg:grid-cols-4
          gap-3
          mb-6
        "
        >
          {/* CRITICAL */}

          <div
            className="
            rounded-2xl
            border border-red-500/15
            bg-red-500/[0.035]
            p-4
          "
          >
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

          <div
            className="
            rounded-2xl
            border border-blue-500/10
            bg-blue-500/[0.025]
            p-4
          "
          >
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

          {/* PEOPLE */}

          <div
            className="
            rounded-2xl
            border border-yellow-500/10
            bg-yellow-500/[0.025]
            p-4
          "
          >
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

          <div
            className="
            rounded-2xl
            border border-green-500/10
            bg-green-500/[0.025]
            p-4
          "
          >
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

        <div
          className="
          rounded-2xl
          border border-white/8
          bg-[#0d131d]
          p-3
          mb-5
        "
        >
          <div
            className="
            flex
            flex-col
            lg:flex-row
            gap-3
          "
          >
            {/* SEARCH */}

            <div className="relative flex-1">
              <Search
                size={16}
                className="
                  absolute
                  left-3
                  top-1/2
                  -translate-y-1/2
                  text-gray-600
                "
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
                  className="
                    absolute
                    right-3
                    top-1/2
                    -translate-y-1/2
                    text-gray-600
                    hover:text-white
                  "
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* PRIORITY */}

            <div className="relative">
              <SlidersHorizontal
                size={14}
                className="
                  absolute
                  left-3
                  top-1/2
                  -translate-y-1/2
                  text-gray-600
                  pointer-events-none
                "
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

              <option value="pending">Pending</option>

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

        {/* RESULT COUNT */}

        <div
          className="
          flex
          items-center
          justify-between
          mb-3
        "
        >
          <p className="text-[10px] uppercase tracking-widest text-gray-600 font-bold">
            {filteredIncidents.length}{" "}
            {filteredIncidents.length === 1 ? "incident" : "incidents"}{" "}
            displayed
          </p>

          <p className="text-[10px] text-gray-700">
            Total received: {stats.total}
          </p>
        </div>

        {/* INCIDENT GRID */}

        {filteredIncidents.length > 0 ? (
          <div
            className="
            grid
            grid-cols-1
            xl:grid-cols-2
            gap-3
          "
          >
            {filteredIncidents.map((incident) => (
              <IncidentCard
                key={incident.id}
                incident={incident}
                onClick={() => onOpenIncident(incident)}
              />
            ))}
          </div>
        ) : (
          <div
            className="
            rounded-2xl
            border border-white/8
            bg-[#0d131d]
            min-h-[300px]
            flex
            flex-col
            items-center
            justify-center
            text-center
          "
          >
            <Search size={30} className="text-gray-700 mb-3" />

            <h3 className="text-sm font-bold text-gray-400">
              No incidents found
            </h3>

            <p className="text-xs text-gray-600 mt-1">
              Try changing your search or filters.
            </p>
          </div>
        )}
      </div>

      {/* DRAWER */}

      <IncidentDrawer
        incident={selectedIncident}
        onClose={onCloseIncident}
        onAcknowledge={onAcknowledge}
        onDispatch={onDispatch}
        onResolve={onResolve}
      />
    </main>
  );
}

export default Incidents;
