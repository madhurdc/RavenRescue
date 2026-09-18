import { Radio, Usb, Database, Activity } from "lucide-react";

const data = {
  gateway: {
    title: "ESP32 Gateway",
    value: "CONNECTED",
    detail: "USB Serial • 115200 baud",
    icon: Radio,
  },

  mesh: {
    title: "RF Mesh",
    value: "ACTIVE",
    detail: "12 nodes • 99.2% delivery",
    icon: Activity,
  },

  serial: {
    title: "USB Serial",
    value: "ONLINE",
    detail: "1,482 packets received",
    icon: Usb,
  },

  database: {
    title: "Local Database",
    value: "HEALTHY",
    detail: "1,482 records • 24 MB",
    icon: Database,
  },
};

export default function NetworkCard({ type }) {
  const item = data[type];
  const Icon = item.icon;

  return (
    <div
      className="
        w-full
        h-[142px]
        rounded-xl
        border
        border-[#202a35]
        bg-[#0d131a]
        p-4
        flex
        flex-col
        transition
        duration-200
        hover:-translate-y-0.5
        hover:border-[#35414e]
      "
    >
      <div className="flex items-start gap-3">
        {/* ICON */}
        <div
          className="
            w-9
            h-9
            shrink-0
            rounded-lg
            bg-green-500/10
            border
            border-green-500/10
            flex
            items-center
            justify-center
          "
        >
          <Icon className="w-4 h-4 text-green-400" />
        </div>

        {/* TEXT */}
        <div className="flex-1 min-w-0">
          <div className="text-[10px] text-gray-500 uppercase tracking-wider leading-tight">
            {item.title}
          </div>

          <div className="mt-1 text-xs font-semibold text-green-400 leading-tight whitespace-nowrap">
            ● {item.value}
          </div>
        </div>
      </div>

      {/* DETAIL */}
      <div className="mt-auto pt-3 text-[9px] text-gray-600 leading-relaxed">
        {item.detail}
      </div>
    </div>
  );
}
