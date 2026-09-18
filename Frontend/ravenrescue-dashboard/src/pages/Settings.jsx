import { useState } from "react";

import {
  Bell,
  Database,
  Eye,
  Globe2,
  Map,
  Monitor,
  Radio,
  Settings as SettingsIcon,
  Shield,
  Volume2,
  WifiOff,
} from "lucide-react";

export default function Settings() {
  const [darkTheme, setDarkTheme] = useState(true);
  const [compactCards, setCompactCards] = useState(false);

  const [soundAlerts, setSoundAlerts] = useState(true);
  const [criticalAlerts, setCriticalAlerts] = useState(true);

  const [showIncidents, setShowIncidents] = useState(true);
  const [showTeams, setShowTeams] = useState(true);
  const [showNodes, setShowNodes] = useState(true);

  return (
    <main className="flex-1 min-h-0 overflow-y-auto bg-[#070a0f] p-4 lg:p-6">
      <div className="mx-auto max-w-[1100px]">
        {/* Header */}

        <div className="mb-6">
          <div className="text-[10px] uppercase tracking-[0.22em] text-gray-500">
            System
          </div>

          <h1 className="mt-1 text-2xl font-semibold text-gray-100">
            Settings
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Configure the RavenRescue command center interface and alerts.
          </p>
        </div>

        <div className="space-y-4">
          {/* Interface */}

          <SettingsSection
            icon={Monitor}
            title="Interface"
            description="Control the appearance and density of the command center."
          >
            <ToggleRow
              icon={Eye}
              title="Dark command theme"
              description="Use the RavenRescue dark operational interface."
              checked={darkTheme}
              onChange={setDarkTheme}
            />

            <ToggleRow
              icon={SettingsIcon}
              title="Compact incident cards"
              description="Reduce spacing inside emergency queue cards."
              checked={compactCards}
              onChange={setCompactCards}
            />
          </SettingsSection>

          {/* Alerts */}

          <SettingsSection
            icon={Bell}
            title="Alerts"
            description="Configure emergency notifications and sound behaviour."
          >
            <ToggleRow
              icon={Volume2}
              title="Emergency sound"
              description="Play a sound when a new SOS is received."
              checked={soundAlerts}
              onChange={setSoundAlerts}
            />

            <ToggleRow
              icon={Shield}
              title="Critical incident notification"
              description="Highlight critical-priority incidents immediately."
              checked={criticalAlerts}
              onChange={setCriticalAlerts}
            />
          </SettingsSection>

          {/* Map */}

          <SettingsSection
            icon={Map}
            title="Map"
            description="Choose which operational information appears on the map."
          >
            <ToggleRow
              icon={Radio}
              title="Show incident markers"
              description="Display active SOS incidents on the offline map."
              checked={showIncidents}
              onChange={setShowIncidents}
            />

            <ToggleRow
              icon={Globe2}
              title="Show team locations"
              description="Display response team positions when available."
              checked={showTeams}
              onChange={setShowTeams}
            />

            <ToggleRow
              icon={Radio}
              title="Show network nodes"
              description="Display ESP32 access nodes and gateway locations."
              checked={showNodes}
              onChange={setShowNodes}
            />
          </SettingsSection>

          {/* System status */}

          <SettingsSection
            icon={Database}
            title="System Status"
            description="Current local RavenRescue system state."
          >
            <SystemStatusRow
              icon={WifiOff}
              label="Offline Mode"
              value="ACTIVE"
              detail="Internet connection not required"
              status="green"
            />

            <SystemStatusRow
              icon={Database}
              label="Local Database"
              value="READY"
              detail="Waiting for backend connection"
              status="green"
            />

            <SystemStatusRow
              icon={Radio}
              label="Network"
              value="OFFLINE"
              detail="No external network required"
              status="gray"
            />
          </SettingsSection>
        </div>

        {/* Footer */}

        <div className="mt-6 flex items-center justify-between border-t border-[#1c252e] pt-4">
          <div className="text-[10px] text-gray-700">
            RavenRescue Command Center
          </div>

          <div className="text-[10px] text-gray-700">
            Frontend configuration
          </div>
        </div>
      </div>
    </main>
  );
}

function SettingsSection({ icon: Icon, title, description, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#202a35] bg-[#0b1016]/80">
      <div className="flex items-start gap-3 border-b border-[#1c252e] px-5 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#111820]">
          <Icon size={16} className="text-gray-500" />
        </div>

        <div>
          <h2 className="text-sm font-semibold text-gray-200">{title}</h2>

          <p className="mt-1 text-xs text-gray-600">{description}</p>
        </div>
      </div>

      <div className="divide-y divide-[#1c252e]">{children}</div>
    </section>
  );
}

function ToggleRow({ icon: Icon, title, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-white/[0.015]">
      <div className="flex min-w-0 items-center gap-3">
        <Icon size={15} className="shrink-0 text-gray-600" />

        <div className="min-w-0">
          <div className="text-xs font-medium text-gray-300">{title}</div>

          <div className="mt-1 text-[10px] text-gray-600">{description}</div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-10 shrink-0 rounded-full border transition ${
          checked
            ? "border-green-400/40 bg-green-400/20"
            : "border-[#303a45] bg-[#111820]"
        }`}
        aria-label={title}
      >
        <span
          className={`absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full transition-all ${
            checked
              ? "left-[21px] bg-green-400 shadow-[0_0_7px_rgba(74,222,128,0.5)]"
              : "left-[3px] bg-gray-600"
          }`}
        />
      </button>
    </div>
  );
}

function SystemStatusRow({ icon: Icon, label, value, detail, status }) {
  const statusClasses =
    status === "green"
      ? "bg-green-400 text-green-400"
      : "bg-gray-500 text-gray-500";

  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="flex items-center gap-3">
        <Icon size={15} className="text-gray-600" />

        <div>
          <div className="text-xs font-medium text-gray-300">{label}</div>

          <div className="mt-1 text-[10px] text-gray-600">{detail}</div>
        </div>
      </div>

      <div className={`flex items-center gap-2 ${statusClasses.split(" ")[1]}`}>
        <span
          className={`h-1.5 w-1.5 rounded-full ${statusClasses.split(" ")[0]}`}
        />

        <span className="text-[9px] font-semibold">{value}</span>
      </div>
    </div>
  );
}
