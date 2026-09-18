import {
  Users,
  Radio,
  MapPin,
  Clock3,
  ShieldCheck,
  Activity,
  UserRound,
  Navigation,
} from "lucide-react";

const teams = [
  {
    id: "TEAM-ALPHA",
    name: "Response Team Alpha",
    type: "Medical Response",
    status: "available",
    members: 4,
    lead: "Dr. Amaan",
    location: "East Gate",
    assignment: "None",
    responseTime: "03:42",
  },
  {
    id: "TEAM-BRAVO",
    name: "Response Team Bravo",
    type: "Search & Rescue",
    status: "deployed",
    members: 5,
    lead: "R. Khan",
    location: "Science Block",
    assignment: "RR-1424",
    responseTime: "05:18",
  },
  {
    id: "TEAM-CHARLIE",
    name: "Response Team Charlie",
    type: "Fire & Rescue",
    status: "deployed",
    members: 6,
    lead: "S. Patil",
    location: "Main Laboratory",
    assignment: "RR-1423",
    responseTime: "04:11",
  },
  {
    id: "TEAM-DELTA",
    name: "Support Team Delta",
    type: "Logistics & Shelter",
    status: "standby",
    members: 3,
    lead: "N. Shaikh",
    location: "Command Center",
    assignment: "None",
    responseTime: "06:02",
  },
];

function statusConfig(status) {
  if (status === "available") {
    return {
      label: "AVAILABLE",
      dot: "bg-green-400",
      text: "text-green-400",
      bg: "bg-green-400/10",
      border: "border-green-400/20",
    };
  }

  if (status === "deployed") {
    return {
      label: "DEPLOYED",
      dot: "bg-yellow-400",
      text: "text-yellow-400",
      bg: "bg-yellow-400/10",
      border: "border-yellow-400/20",
    };
  }

  return {
    label: "STANDBY",
    dot: "bg-gray-400",
    text: "text-gray-400",
    bg: "bg-gray-400/10",
    border: "border-gray-400/20",
  };
}

export default function Teams() {
  const available = teams.filter((team) => team.status === "available").length;
  const deployed = teams.filter((team) => team.status === "deployed").length;
  const totalMembers = teams.reduce((sum, team) => sum + team.members, 0);

  return (
    <main className="flex-1 min-h-0 overflow-y-auto bg-[#070a0f] p-4 lg:p-6">
      <div className="mx-auto max-w-[1500px]">
        {/* Header */}

        <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-gray-500">
              Operations
            </div>

            <h1 className="mt-1 text-2xl font-semibold text-gray-100">
              Response Teams
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Monitor field teams, availability and active assignments.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-[#202a35] bg-[#0b1016]/70 px-3 py-2">
            <span className="h-2 w-2 rounded-full bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.6)]" />

            <span className="text-xs text-gray-400">
              Field network operational
            </span>
          </div>
        </div>

        {/* Summary cards */}

        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            icon={Users}
            label="Total Teams"
            value={teams.length}
            detail="Registered response units"
          />

          <SummaryCard
            icon={ShieldCheck}
            label="Available"
            value={available}
            detail="Ready for dispatch"
          />

          <SummaryCard
            icon={Navigation}
            label="Deployed"
            value={deployed}
            detail="Currently in field"
          />

          <SummaryCard
            icon={UserRound}
            label="Field Personnel"
            value={totalMembers}
            detail="Across all teams"
          />
        </div>

        {/* Teams */}

        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-gray-200">
              Active Response Units
            </h2>

            <p className="mt-1 text-xs text-gray-600">
              Current team status and assignments
            </p>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-gray-600">
            <Activity size={13} />
            LIVE STATUS
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {teams.map((team) => {
            const status = statusConfig(team.status);

            return (
              <div
                key={team.id}
                className="group rounded-xl border border-[#202a35] bg-[#0b1016]/80 p-5 transition hover:border-[#35414e] hover:bg-[#0d131a]"
              >
                {/* Top */}

                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#28323d] bg-[#111820]">
                      <Users size={19} className="text-gray-400" />
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-gray-100">
                        {team.name}
                      </h3>

                      <p className="mt-1 text-xs text-gray-500">{team.type}</p>
                    </div>
                  </div>

                  <div
                    className={`flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1 ${status.bg} ${status.border}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${status.dot}`}
                    />

                    <span className={`text-[9px] font-semibold ${status.text}`}>
                      {status.label}
                    </span>
                  </div>
                </div>

                {/* Details */}

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <InfoItem
                    icon={UserRound}
                    label="TEAM LEAD"
                    value={team.lead}
                  />

                  <InfoItem
                    icon={Users}
                    label="MEMBERS"
                    value={`${team.members} personnel`}
                  />

                  <InfoItem
                    icon={MapPin}
                    label="LOCATION"
                    value={team.location}
                  />

                  <InfoItem
                    icon={Radio}
                    label="ASSIGNMENT"
                    value={team.assignment}
                  />
                </div>

                {/* Footer */}

                <div className="mt-5 flex items-center justify-between border-t border-[#1c252e] pt-4">
                  <div className="flex items-center gap-2">
                    <Clock3 size={13} className="text-gray-600" />

                    <span className="text-[10px] text-gray-600">
                      AVG RESPONSE
                    </span>

                    <span className="text-xs text-gray-400">
                      {team.responseTime}
                    </span>
                  </div>

                  <span className="text-[9px] tracking-wider text-gray-700">
                    {team.id}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

function SummaryCard({ icon: Icon, label, value, detail }) {
  return (
    <div className="rounded-xl border border-[#202a35] bg-[#0b1016]/80 p-4 transition hover:border-[#35414e]">
      <div className="flex items-center justify-between">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111820]">
          <Icon size={17} className="text-gray-500" />
        </div>

        <span className="text-2xl font-semibold text-gray-100">{value}</span>
      </div>

      <div className="mt-4 text-xs font-medium text-gray-300">{label}</div>

      <div className="mt-1 text-[10px] text-gray-600">{detail}</div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="rounded-lg border border-[#1c252e] bg-[#090e14] p-3">
      <div className="flex items-center gap-2">
        <Icon size={13} className="text-gray-600" />

        <span className="text-[9px] tracking-wider text-gray-600">{label}</span>
      </div>

      <div className="mt-2 truncate text-xs text-gray-300">{value}</div>
    </div>
  );
}
