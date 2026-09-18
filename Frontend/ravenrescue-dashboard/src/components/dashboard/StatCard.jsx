import { AlertTriangle, Activity, Users, CheckCircle2 } from "lucide-react";

const icons = {
  critical: AlertTriangle,
  active: Activity,
  people: Users,
  resolved: CheckCircle2,
};

export default function StatCard({ type, value, label, description }) {
  const Icon = icons[type];

  const styles = {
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
  };

  const style = styles[type];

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
          SHRUNK CARD
          ONLY ICON + NUMBER
          ===================================================== */}

      <div
        className="
          flex
          flex-col
          items-center
          justify-center
          h-full
          min-h-[150px]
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
            mt-4
            text-3xl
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
                text-gray-600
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
            text-3xl
            font-bold
            leading-none
            tracking-tight
            text-white
          "
        >
          {value}
        </div>

        {/* Description */}

        <div
          className="
            mt-4
            min-h-[28px]
            text-[10px]
            leading-[1.45]
            text-gray-600
          "
        >
          {description}
        </div>
      </div>
    </div>
  );
}
