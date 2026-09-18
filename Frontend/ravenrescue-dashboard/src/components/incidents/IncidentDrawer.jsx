import {
  X,
  MapPin,
  Users,
  Radio,
  Route,
  Wifi,
  CheckCircle2,
  Navigation,
  ShieldAlert,
  Activity,
  Zap,
  CheckSquare,
} from "lucide-react";

const priorityConfig = {
  critical: {
    label: "CRITICAL",
    color: "#ef4444",
    bg: "bg-red-500/10",
    border: "border-red-500/30",
  },

  medium: {
    label: "MEDIUM",
    color: "#facc15",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/30",
  },

  low: {
    label: "LOW",
    color: "#22c55e",
    bg: "bg-green-500/10",
    border: "border-green-500/30",
  },
};

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-white/[0.025] border border-white/5 p-3">
      <div className="flex items-center gap-2 text-gray-500 mb-1">
        <Icon size={13} />
        <span className="text-[9px] uppercase tracking-widest font-bold">
          {label}
        </span>
      </div>

      <p className="text-sm text-gray-200 font-medium capitalize">{value}</p>
    </div>
  );
}

function TimelineItem({ title, time, active = false, completed = false }) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div
          className={`
            w-2.5 h-2.5
            rounded-full
            mt-1
            ${active ? "ring-4 ring-red-500/10" : ""}
          `}
          style={{
            backgroundColor: completed || active ? "#ef4444" : "#374151",
          }}
        />

        <div className="w-px h-full bg-white/5 mt-1" />
      </div>

      <div className="pb-5">
        <p
          className={`text-xs font-semibold ${
            active ? "text-gray-100" : "text-gray-500"
          }`}
        >
          {title}
        </p>

        {time && (
          <p className="text-[10px] text-gray-600 font-mono mt-1">{time}</p>
        )}
      </div>
    </div>
  );
}

function IncidentDrawer({
  incident,
  onClose,
  onAcknowledge,
  onDispatch,
  onResolve,
  onUpdateVerification,
}) {
  if (!incident) return null;

  const priorityKey = String(incident.priority || "medium").toLowerCase();
  const priority = priorityConfig[priorityKey] || priorityConfig.medium;

  const statusKey = String(incident.status || "reported").toLowerCase();
  const isResolved = statusKey === "resolved";
  const isDispatched = statusKey === "dispatched";

  const targetId = incident.rawId || incident.id;
  const currentVerification = String(
    incident.verificationStatus || incident.verification_status || "UNVERIFIED"
  ).toUpperCase();

  return (
    <>
      {/* Background overlay */}
      <div
        onClick={onClose}
        className="
          fixed inset-0
          bg-black/60
          backdrop-blur-[2px]
          z-40
        "
      />

      {/* Drawer */}
      <aside
        className="
          fixed
          top-0
          right-0
          h-screen
          w-full
          sm:w-[460px]
          bg-[#090e16]
          border-l border-white/10
          z-50
          shadow-2xl
          flex flex-col
        "
      >
        {/* HEADER */}
        <div className="p-5 border-b border-white/8">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <ShieldAlert size={16} style={{ color: priority.color }} />

                <span
                  className="text-[10px] font-bold tracking-widest"
                  style={{ color: priority.color }}
                >
                  INCIDENT COMMAND
                </span>
              </div>

              <h2 className="text-lg font-bold text-white">#{incident.id}</h2>

              <p className="text-xs text-gray-500 mt-1 capitalize">
                {incident.type} emergency
              </p>
            </div>

            <button
              onClick={onClose}
              className="
                w-9 h-9
                rounded-lg
                bg-white/5
                hover:bg-white/10
                flex items-center justify-center
                text-gray-400
                hover:text-white
                transition
              "
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* SCROLLABLE CONTENT */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* PRIORITY */}
          <div
            className={`
              rounded-2xl
              p-4
              border
              ${priority.bg}
              ${priority.border}
              mb-5
            `}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold">
                  Emergency Priority
                </p>

                <div className="flex items-center gap-2 mt-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{
                      backgroundColor: priority.color,
                    }}
                  />

                  <span
                    className="font-black text-sm tracking-wider"
                    style={{
                      color: priority.color,
                    }}
                  >
                    {priority.label}
                  </span>
                </div>
              </div>

              {priorityKey === "critical" && (
                <div className="relative">
                  <div
                    className="
                      absolute inset-0
                      rounded-full
                      bg-red-500/20
                      animate-ping
                    "
                  />

                  <div className="relative p-2 rounded-full bg-red-500/10">
                    <Zap size={18} className="text-red-400" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* BASIC INFO */}
          <div className="grid grid-cols-2 gap-3">
            <InfoItem icon={Users} label="Victims" value={incident.victims ?? 1} />

            <InfoItem icon={Activity} label="Status" value={statusKey} />

            <InfoItem
              icon={MapPin}
              label="Latitude"
              value={Number(incident.lat ?? 12.9716).toFixed(6)}
            />

            <InfoItem
              icon={MapPin}
              label="Longitude"
              value={Number(incident.lng ?? 77.5946).toFixed(6)}
            />
          </div>

          {/* VERIFICATION CONTROL */}
          <div className="mt-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckSquare size={13} className="text-blue-400" />
              <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold">
                Verification Status
              </p>
            </div>
            <select
              value={currentVerification}
              onChange={(e) =>
                onUpdateVerification && onUpdateVerification(targetId, e.target.value)
              }
              className="
                w-full
                h-10
                px-3
                rounded-xl
                bg-[#101722]
                border border-white/10
                text-xs
                font-semibold
                text-gray-200
                outline-none
                focus:border-blue-500/50
              "
            >
              <option value="UNVERIFIED">UNVERIFIED</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="ASSIGNED">ASSIGNED</option>
              <option value="IN_PROGRESS">IN PROGRESS</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>
          </div>

          {/* LOCATION */}
          <div className="mt-5">
            <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold mb-2">
              Location / Landmark
            </p>

            <div className="rounded-xl border border-white/5 bg-white/[0.025] p-4">
              <div className="flex gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                  <MapPin size={17} className="text-blue-400" />
                </div>

                <div>
                  <p className="text-sm text-gray-200">
                    {incident.location || "Unknown"}
                  </p>

                  <p className="text-[10px] text-gray-600 font-mono mt-1">
                    {Number(incident.lat ?? 12.9716).toFixed(6)},{" "}
                    {Number(incident.lng ?? 77.5946).toFixed(6)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* DETAILS */}
          <div className="mt-5">
            <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold mb-2">
              Citizen Report
            </p>

            <div className="rounded-xl border border-white/5 bg-white/[0.025] p-4">
              <p className="text-sm leading-6 text-gray-300">
                {incident.details}
              </p>
            </div>
          </div>

          {/* NETWORK */}
          <div className="mt-5">
            <div className="flex items-center gap-2 mb-3">
              <Radio size={14} className="text-purple-400" />

              <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold">
                Mesh Network
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-white/[0.025] border border-white/5 p-3 text-center">
                <Route size={14} className="mx-auto text-purple-400 mb-2" />

                <p className="text-lg font-bold text-white">
                  {incident.hops ?? 1}
                </p>

                <p className="text-[8px] uppercase tracking-wider text-gray-600">
                  Hops
                </p>
              </div>

              <div className="rounded-xl bg-white/[0.025] border border-white/5 p-3 text-center">
                <Wifi size={14} className="mx-auto text-green-400 mb-2" />

                <p className="text-lg font-bold text-white">
                  {incident.latency ?? 0}
                </p>

                <p className="text-[8px] uppercase tracking-wider text-gray-600">
                  ms
                </p>
              </div>

              <div className="rounded-xl bg-white/[0.025] border border-white/5 p-3 text-center">
                <Activity size={14} className="mx-auto text-blue-400 mb-2" />

                <p className="text-lg font-bold text-white">
                  {incident.retries ?? 0}
                </p>

                <p className="text-[8px] uppercase tracking-wider text-gray-600">
                  Retries
                </p>
              </div>
            </div>
          </div>

          {/* TIMELINE */}
          <div className="mt-6">
            <p className="text-[9px] text-gray-500 uppercase tracking-widest font-bold mb-4">
              Incident Timeline
            </p>

            <div>
              <TimelineItem
                title="SOS received by Gateway"
                time={incident.received}
                completed
                active
              />

              <TimelineItem
                title="Incident acknowledged"
                time={
                  statusKey === "acknowledged" ||
                  statusKey === "dispatched" ||
                  statusKey === "resolved"
                    ? "Acknowledged"
                    : null
                }
                completed={
                  statusKey === "acknowledged" ||
                  statusKey === "dispatched" ||
                  statusKey === "resolved"
                }
              />

              <TimelineItem
                title="Response team dispatched"
                time={isDispatched || isResolved ? "Response dispatched" : null}
                completed={isDispatched || isResolved}
              />

              <TimelineItem
                title="Incident resolved"
                time={isResolved ? "Resolved" : null}
                completed={isResolved}
                active={isResolved}
              />
            </div>
          </div>
        </div>

        {/* ACTION BAR */}
        <div className="border-t border-white/8 p-4 bg-[#080c13]">
          {!isResolved ? (
            <div className="space-y-2">
              {/* ACKNOWLEDGE */}
              {statusKey === "reported" || statusKey === "received" || statusKey === "pending" ? (
                <button
                  onClick={() => onAcknowledge && onAcknowledge(targetId)}
                  className="
                    w-full
                    h-11
                    rounded-xl
                    bg-yellow-500/10
                    border border-yellow-500/25
                    text-yellow-400
                    hover:bg-yellow-500/20
                    transition
                    flex items-center justify-center gap-2
                    text-xs font-bold
                  "
                >
                  <CheckCircle2 size={16} />
                  ACKNOWLEDGE INCIDENT
                </button>
              ) : null}

              {/* DISPATCH */}
              {!isDispatched && (
                <button
                  onClick={() => onDispatch && onDispatch(targetId)}
                  className="
                    w-full
                    h-11
                    rounded-xl
                    bg-blue-500
                    hover:bg-blue-400
                    text-white
                    transition
                    flex items-center justify-center gap-2
                    text-xs font-bold
                    shadow-lg
                    shadow-blue-500/10
                  "
                >
                  <Navigation size={16} />
                  DISPATCH RESPONSE TEAM
                </button>
              )}

              {/* RESOLVE */}
              <button
                onClick={() => onResolve && onResolve(targetId)}
                className="
                  w-full
                  h-11
                  rounded-xl
                  bg-green-500/10
                  border border-green-500/25
                  text-green-400
                  hover:bg-green-500/20
                  transition
                  flex items-center justify-center gap-2
                  text-xs font-bold
                "
              >
                <CheckCircle2 size={16} />
                MARK INCIDENT RESOLVED
              </button>
            </div>
          ) : (
            <div
              className="
                rounded-xl
                bg-green-500/10
                border border-green-500/20
                p-4
                text-center
              "
            >
              <CheckCircle2 size={22} className="text-green-400 mx-auto mb-2" />

              <p className="text-sm font-bold text-green-400">
                INCIDENT RESOLVED
              </p>

              <p className="text-[10px] text-gray-600 mt-1">
                This SOS has been closed.
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

export default IncidentDrawer;
