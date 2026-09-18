import {
  AlertTriangle,
  Activity,
  Users,
  CheckCircle2,
  ShieldAlert,
  Wifi,
  Radio,
  Zap,
} from "lucide-react";

const icons = {
  total: ShieldAlert,
  critical: AlertTriangle,
  active: Activity,
  people: Users,
  resolved: CheckCircle2,
  nodes: Wifi,
  delivery: Radio,
  latency: Zap,
};

export default function StatCard({ type, value, label, description }) {
  const Icon = icons[type] || Activity;

  const styles = {
    total: {
      icon: "text-indigo-400",
      bg: "bg-indigo-500/10",
      border: "border-indigo-500/10",
    },
    critical: {
      icon: "text-red-400",
      bg: "bg-red-500/10",
      border: "border-red-500/10",
    },
    active: {
      icon: "text-yellow-400",
      bg: "bg-yellow-500/10",
      border: "border-yellow-500/10",
    },
    people: {
      icon: "text-blue-400",
      bg: "bg-blue-500/10",
      border: "border-blue-500/10",
    },
    resolved: {
      icon: "text-green-400",
      bg: "bg-green-500/10",
      border: "border-green-500/10",
    },
    nodes: {
      icon: "text-cyan-400",
      bg: "bg-cyan-500/10",
      border: "border-cyan-500/10",
    },
    delivery: {
      icon: "text-emerald-400",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/10",
    },
    latency: {
      icon: "text-amber-400",
      bg: "bg-amber-500/10",
      border: "border-amber-500/10",
    },
  };

  const style = styles[type] || styles.active;

  return (
    <div
      className="
        group
        relative
        overflow-hidden
        min-w-0
        rounded-xl
        bg-[#0d131a]
        border border-[#202a35]
        p-4
        lg:p-5
        transition-all
        duration-300
        hover:-translate-y-1
        hover:border-[#34404d]
        hover:shadow-2xl
      "
    >
      {/* Background glow */}

      <div
        className={`
          pointer-events-none
          absolute
          -right-8
          -top-8
          w-24
          h-24
          rounded-full
          blur-3xl
          opacity-20
          ${style.bg}
        `}
      />

      {/* =====================================================
          SHRUNK CARD (Mobile / Compact)
          ===================================================== */}

      <div
        className="
          flex
          flex-col
          items-center
          justify-center
          h-full
          min-h-[120px]
          lg:hidden
        "
      >
        {/* Icon */}

        <div
          className={`
            flex
            h-10
            w-10
            items-center
            justify-center
            rounded-xl
            ${style.bg}
            border
            ${style.border}
          `}
        >
          <Icon className={`h-5 w-5 ${style.icon}`} />
        </div>

        {/* Number */}

        <div
          className="
            mt-3
            text-2xl
            font-bold
            leading-none
            tracking-tight
            text-white
          "
        >
          {value}
        </div>
      </div>

      {/* =====================================================
          NORMAL DESKTOP CARD
          ===================================================== */}

      <div className="hidden lg:block">
        {/* Header */}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div
              className="
                text-[10px]
                uppercase
                tracking-[0.18em]
                leading-[1.4]
                text-gray-400
                font-medium
              "
            >
              {label}
            </div>
          </div>

          {/* Icon */}

          <div
            className={`
              flex
              h-10
              w-10
              shrink-0
              items-center
              justify-center
              rounded-xl
              ${style.bg}
              border
              ${style.border}
            `}
          >
            <Icon className={`w-5 h-5 ${style.icon}`} />
          </div>
        </div>

        {/* Number */}

        <div
          className="
            mt-3
            text-2xl
            xl:text-3xl
            font-bold
            leading-none
            tracking-tight
            text-white
          "
        >
          {value}
        </div>

        {/* Description */}

        {description && (
          <div
            className="
              mt-3
              text-[10px]
              leading-[1.45]
              text-gray-500
            "
          >
            {description}
          </div>
        )}
      </div>
    </div>
  );
}
