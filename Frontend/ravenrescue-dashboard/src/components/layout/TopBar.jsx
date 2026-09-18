import { useEffect, useState } from "react";

import {
  WifiOff,
  Radio,
  Database,
  Volume2,
  VolumeX,
  Clock,
} from "lucide-react";

export default function TopBar({ soundEnabled, setSoundEnabled }) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formattedTime = currentTime.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <header
      className="
        min-h-[76px]
        bg-[#0b1016]
        border-b
        border-[#1d2630]
        flex
        items-center
        justify-between
        gap-4
        px-4
        lg:px-6
      "
    >
      {/* LEFT */}

      <div className="min-w-0">
        <div className="text-[10px] lg:text-xs text-gray-500 uppercase tracking-widest">
          Field Command
        </div>

        <div className="text-base lg:text-lg font-semibold mt-1 truncate">
          Command Overview
        </div>
      </div>

      {/* STATUS */}

      <div className="flex items-center gap-2 lg:gap-3 shrink-0">
        <div className="hidden xl:block">
          <StatusItem icon={Radio} label="MESH" value="ACTIVE" active />
        </div>

        <div className="hidden xl:block">
          <StatusItem icon={Database} label="DATABASE" value="READY" active />
        </div>

        <div className="hidden lg:block">
          <StatusItem icon={WifiOff} label="NETWORK" value="OFFLINE" />
        </div>

        {/* SOUND */}

        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          title={soundEnabled ? "Disable sound" : "Enable sound"}
          className="
            w-9
            h-9
            rounded-lg
            border
            border-[#202a35]
            bg-[#10161d]
            flex
            items-center
            justify-center
            hover:bg-[#171e27]
            transition
          "
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-gray-400" />
          ) : (
            <VolumeX className="w-4 h-4 text-gray-600" />
          )}
        </button>

        <div className="h-8 w-px bg-[#202a35]" />

        {/* LIVE CLOCK */}

        <div
          className="
            flex
            items-center
            gap-2
            text-gray-400
          "
        >
          <Clock className="w-4 h-4" />

          <span
            className="
              font-mono
              text-xs
              lg:text-sm
              text-gray-300
              tabular-nums
            "
          >
            {formattedTime}
          </span>
        </div>
      </div>
    </header>
  );
}

function StatusItem({ icon: Icon, label, value, active }) {
  return (
    <div
      className="
        flex
        items-center
        gap-2
        px-3
        py-2
        rounded-lg
        bg-[#10161d]
        border
        border-[#202a35]
      "
    >
      <Icon className="w-3.5 h-3.5 text-gray-500" />

      <div className="text-[9px]">
        <div className="text-gray-600">{label}</div>

        <div className={active ? "text-green-400" : "text-gray-500"}>
          {value}
        </div>
      </div>
    </div>
  );
}
