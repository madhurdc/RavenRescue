import { MapPin, Users, Clock3, ChevronRight, Activity } from "lucide-react";

const priorityConfig = {
  critical: {
    label: "CRITICAL",
    color: "#ef4444",
    bg: "bg-red-500/10",
    border: "border-red-500/30",
    text: "text-red-400",
  },

  medium: {
    label: "MEDIUM",
    color: "#facc15",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/30",
    text: "text-yellow-400",
  },

  low: {
    label: "LOW",
    color: "#22c55e",
    bg: "bg-green-500/10",
    border: "border-green-500/30",
    text: "text-green-400",
  },
};

const statusConfig = {
  reported: {
    label: "REPORTED",
    className: "text-red-400 bg-red-500/10",
  },

  pending: {
    label: "PENDING",
    className: "text-orange-400 bg-orange-500/10",
  },

  acknowledged: {
    label: "ACKNOWLEDGED",
    className: "text-yellow-400 bg-yellow-500/10",
  },

  dispatched: {
    label: "DISPATCHED",
    className: "text-blue-400 bg-blue-500/10",
  },

  resolved: {
    label: "RESOLVED",
    className: "text-green-400 bg-green-500/10",
  },
};

function IncidentCard({ incident, onClick }) {
  const priority = priorityConfig[incident.priority] || priorityConfig.medium;

  const status = statusConfig[incident.status] || statusConfig.reported;

  return (
    <button
      onClick={onClick}
      className="
        group
        w-full
        text-left
        rounded-2xl
        border border-white/8
        bg-[#0d131d]
        hover:bg-[#111a27]
        hover:border-white/15
        transition-all
        duration-200
        p-4
        relative
        overflow-hidden
      "
    >
      {/* Priority indicator */}
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px]"
        style={{ backgroundColor: priority.color }}
      />

      <div className="flex items-start justify-between gap-4">
        {/* Left */}
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`
              w-10 h-10
              rounded-xl
              flex items-center justify-center
              shrink-0
              ${priority.bg}
            `}
          >
            <Activity size={18} style={{ color: priority.color }} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-gray-100 capitalize">
                {incident.type}
              </h3>

              <span
                className={`
                  px-2 py-0.5
                  rounded-md
                  text-[9px]
                  font-bold
                  tracking-wider
                  ${priority.bg}
                  ${priority.text}
                  border ${priority.border}
                `}
              >
                {priority.label}
              </span>
            </div>

            <p className="text-xs text-gray-500 font-mono mt-1">
              #{incident.id}
            </p>
          </div>
        </div>

        <ChevronRight
          size={17}
          className="
            text-gray-600
            group-hover:text-gray-300
            group-hover:translate-x-1
            transition-all
            shrink-0
          "
        />
      </div>

      {/* Details */}
      <p className="text-xs text-gray-400 mt-4 line-clamp-2">
        {incident.details}
      </p>

      {/* Information */}
      <div className="flex items-center gap-4 mt-4 flex-wrap">
        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
          <MapPin size={13} />
          <span>{incident.location || "Unknown location"}</span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
          <Users size={13} />
          <span>
            {incident.victims} {incident.victims === 1 ? "person" : "people"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
          <Clock3 size={13} />
          <span>{incident.received || "Just now"}</span>
        </div>
      </div>

      {/* Bottom status */}
      <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
        <span
          className={`
            px-2 py-1
            rounded-md
            text-[9px]
            font-bold
            tracking-wider
            ${status.className}
          `}
        >
          {status.label}
        </span>

        <span className="text-[10px] text-gray-600">
          {incident.hops ?? 0} mesh hops
        </span>
      </div>
    </button>
  );
}

export default IncidentCard;
