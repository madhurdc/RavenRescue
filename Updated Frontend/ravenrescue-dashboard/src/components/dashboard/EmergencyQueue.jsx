import { MapPin, Users, Clock, ChevronRight } from "lucide-react";

export default function EmergencyQueue({ incidents, onSelect }) {
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-sm font-semibold">Active Emergencies</div>

          <div className="text-[10px] text-gray-600 mt-1">
            Live incident queue
          </div>
        </div>

        <div className="px-2 py-1 rounded-md bg-red-500/10 text-red-400 text-[10px]">
          {incidents.length} ACTIVE
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        {incidents.map((incident) => (
          <button
            key={incident.id}
            onClick={() => onSelect(incident)}
            className="
              w-full
              text-left
              group
              rounded-xl
              border
              border-[#202a35]
              bg-[#0d131a]
              p-3
              transition-all
              duration-200
              hover:bg-[#121a22]
              hover:border-[#35414e]
            "
          >
            <div className="flex items-start gap-3">
              {/* Priority indicator */}

              <div
                className={`
                  mt-1
                  w-2.5
                  h-2.5
                  rounded-full
                  shrink-0
                  ${
                    incident.priority === "critical"
                      ? "bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.7)]"
                      : incident.priority === "medium"
                        ? "bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.5)]"
                        : "bg-green-500"
                  }
                `}
              />

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold">{incident.type}</div>

                  <ChevronRight className="w-3.5 h-3.5 text-gray-700 group-hover:text-gray-400 transition" />
                </div>

                <div className="text-[10px] text-gray-600 mt-1">
                  #{incident.id}
                </div>

                <div className="flex items-center gap-3 mt-3">
                  <div className="flex items-center gap-1 text-[9px] text-gray-500">
                    <MapPin className="w-3 h-3" />
                    {incident.location}
                  </div>

                  <div className="flex items-center gap-1 text-[9px] text-gray-500">
                    <Users className="w-3 h-3" />
                    {incident.victims}
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3">
                  <span className="text-[9px] uppercase tracking-wider text-gray-600">
                    {incident.status}
                  </span>

                  <span className="flex items-center gap-1 text-[9px] text-gray-600">
                    <Clock className="w-3 h-3" />
                    {incident.received}
                  </span>
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
