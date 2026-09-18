import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Gauge,
  Radio,
  TrendingUp,
  Siren,
} from "lucide-react";

const incidents = [
  {
    id: "RR-1425",
    type: "Medical",
    priority: "critical",
    status: "reported",
    latency: 384,
  },
  {
    id: "RR-1424",
    type: "Trapped",
    priority: "medium",
    status: "acknowledged",
    latency: 421,
  },
  {
    id: "RR-1423",
    type: "Fire",
    priority: "critical",
    status: "dispatched",
    latency: 298,
  },
  {
    id: "RR-1422",
    type: "Shelter",
    priority: "low",
    status: "resolved",
    latency: 512,
  },
  {
    id: "RR-1421",
    type: "Medical",
    priority: "medium",
    status: "pending",
    latency: 346,
  },
  {
    id: "RR-1420",
    type: "Fire",
    priority: "critical",
    status: "resolved",
    latency: 312,
  },
  {
    id: "RR-1419",
    type: "Trapped",
    priority: "medium",
    status: "resolved",
    latency: 405,
  },
  {
    id: "RR-1418",
    type: "Medical",
    priority: "low",
    status: "resolved",
    latency: 377,
  },
  {
    id: "RR-1417",
    type: "Shelter",
    priority: "low",
    status: "resolved",
    latency: 455,
  },
];

const activityData = [4, 7, 5, 9, 6, 11, 8, 13, 10, 15, 12, 17];

const typeData = [
  { type: "Medical", count: 34 },
  { type: "Fire", count: 21 },
  { type: "Trapped", count: 18 },
  { type: "Shelter", count: 12 },
];

export default function Statistics() {
  const total = incidents.length;
  const critical = incidents.filter((i) => i.priority === "critical").length;
  const medium = incidents.filter((i) => i.priority === "medium").length;
  const low = incidents.filter((i) => i.priority === "low").length;

  const resolved = incidents.filter((i) => i.status === "resolved").length;
  const active = total - resolved;

  const averageLatency = Math.round(
    incidents.reduce((sum, incident) => sum + incident.latency, 0) / total,
  );

  return (
    <main className="flex-1 min-h-0 overflow-y-auto bg-[#070a0f] p-4 lg:p-6">
      <div className="mx-auto max-w-[1500px]">
        {/* Header */}

        <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-gray-500">
              Analytics
            </div>

            <h1 className="mt-1 text-2xl font-semibold text-gray-100">
              Incident Statistics
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Operational overview of emergency activity and response
              performance.
            </p>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-gray-600">
            <Activity size={14} />
            LIVE ANALYTICS
          </div>
        </div>

        {/* Main statistics */}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={Siren}
            label="Total Incidents"
            value="142"
            detail="+18% from previous period"
          />

          <StatCard
            icon={AlertTriangle}
            label="Critical Incidents"
            value="31"
            detail="Requires immediate response"
            danger
          />

          <StatCard
            icon={Activity}
            label="Active Incidents"
            value="24"
            detail="Currently being monitored"
          />

          <StatCard
            icon={CheckCircle2}
            label="Resolved"
            value="118"
            detail="Successfully closed"
            success
          />
        </div>

        {/* Performance */}

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <PerformanceCard
            icon={Clock3}
            label="Average Response Time"
            value="04:21"
            detail="minutes"
          />

          <PerformanceCard
            icon={Gauge}
            label="Average Network Latency"
            value={`${averageLatency} ms`}
            detail="across received SOS packets"
          />

          <PerformanceCard
            icon={Radio}
            label="Packet Delivery"
            value="98.7%"
            detail="successful transmissions"
          />
        </div>

        {/* Charts */}

        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
          {/* Activity chart */}

          <div className="rounded-xl border border-[#202a35] bg-[#0b1016]/80 p-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-sm font-semibold text-gray-200">
                  Incident Activity
                </h2>

                <p className="mt-1 text-xs text-gray-600">
                  Incoming incidents over the monitored period
                </p>
              </div>

              <TrendingUp size={17} className="text-gray-600" />
            </div>

            <div className="mt-6 flex h-52 items-end gap-2 border-b border-l border-[#1c252e] px-3 pb-0">
              {activityData.map((value, index) => (
                <div
                  key={index}
                  className="group relative flex h-full flex-1 items-end"
                >
                  <div
                    className="w-full rounded-t bg-red-500/70 transition group-hover:bg-red-400"
                    style={{
                      height: `${(value / 17) * 100}%`,
                    }}
                  />

                  <div className="absolute -top-5 left-1/2 hidden -translate-x-1/2 text-[9px] text-gray-500 group-hover:block">
                    {value}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex justify-between text-[9px] text-gray-700">
              <span>00:00</span>
              <span>04:00</span>
              <span>08:00</span>
              <span>12:00</span>
              <span>16:00</span>
              <span>20:00</span>
              <span>24:00</span>
            </div>
          </div>

          {/* Incident type chart */}

          <div className="rounded-xl border border-[#202a35] bg-[#0b1016]/80 p-5">
            <div>
              <h2 className="text-sm font-semibold text-gray-200">
                Incidents by Type
              </h2>

              <p className="mt-1 text-xs text-gray-600">
                Distribution across emergency categories
              </p>
            </div>

            <div className="mt-6 space-y-5">
              {typeData.map((item) => {
                const percentage = Math.round((item.count / 85) * 100);

                return (
                  <div key={item.type}>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs text-gray-400">{item.type}</span>

                      <span className="text-xs text-gray-500">
                        {item.count}
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-[#151c24]">
                      <div
                        className="h-full rounded-full bg-gray-500 transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Priority + status */}

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#202a35] bg-[#0b1016]/80 p-5">
            <h2 className="text-sm font-semibold text-gray-200">
              Priority Distribution
            </h2>

            <div className="mt-5 space-y-4">
              <PriorityRow
                label="Critical"
                value={critical}
                total={total}
                color="bg-red-500"
              />

              <PriorityRow
                label="Medium"
                value={medium}
                total={total}
                color="bg-yellow-400"
              />

              <PriorityRow
                label="Low"
                value={low}
                total={total}
                color="bg-green-500"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#202a35] bg-[#0b1016]/80 p-5">
            <h2 className="text-sm font-semibold text-gray-200">
              Incident Status
            </h2>

            <div className="mt-5 flex items-center gap-6">
              <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-[10px] border-green-500/30">
                <div className="text-center">
                  <div className="text-xl font-semibold text-gray-100">
                    {Math.round((resolved / total) * 100)}%
                  </div>

                  <div className="text-[8px] uppercase tracking-wider text-gray-600">
                    resolved
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <StatusLine
                  label="Active"
                  value={active}
                  color="bg-yellow-400"
                />

                <StatusLine
                  label="Resolved"
                  value={resolved}
                  color="bg-green-500"
                />

                <StatusLine label="Total" value={total} color="bg-gray-500" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function StatCard({ icon: Icon, label, value, detail, danger, success }) {
  return (
    <div className="rounded-xl border border-[#202a35] bg-[#0b1016]/80 p-5 transition hover:border-[#35414e]">
      <div className="flex items-center justify-between">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111820]">
          <Icon size={17} className="text-gray-500" />
        </div>

        <span
          className={`text-3xl font-semibold ${
            danger
              ? "text-red-400"
              : success
                ? "text-green-400"
                : "text-gray-100"
          }`}
        >
          {value}
        </span>
      </div>

      <div className="mt-5 text-xs font-medium text-gray-300">{label}</div>

      <div className="mt-1 text-[10px] text-gray-600">{detail}</div>
    </div>
  );
}

function PerformanceCard({ icon: Icon, label, value, detail }) {
  return (
    <div className="rounded-xl border border-[#202a35] bg-[#0b1016]/80 p-4">
      <div className="flex items-center gap-2">
        <Icon size={15} className="text-gray-600" />

        <span className="text-[9px] uppercase tracking-wider text-gray-600">
          {label}
        </span>
      </div>

      <div className="mt-4 text-2xl font-semibold text-gray-100">{value}</div>

      <div className="mt-1 text-[10px] text-gray-600">{detail}</div>
    </div>
  );
}

function PriorityRow({ label, value, total, color }) {
  const percentage = Math.round((value / total) * 100);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${color}`} />

          <span className="text-xs text-gray-400">{label}</span>
        </div>

        <span className="text-xs text-gray-500">{value}</span>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-[#151c24]">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function StatusLine({ label, value, color }) {
  return (
    <div className="flex min-w-[150px] items-center justify-between gap-8">
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${color}`} />

        <span className="text-xs text-gray-500">{label}</span>
      </div>

      <span className="text-sm font-medium text-gray-300">{value}</span>
    </div>
  );
}
