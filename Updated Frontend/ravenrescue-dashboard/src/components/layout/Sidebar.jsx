import {
  LayoutDashboard,
  AlertTriangle,
  Map,
  Radio,
  Users,
  BarChart3,
  Settings,
  Layers3,
} from "lucide-react";

function Sidebar({ activePage, setActivePage }) {
  const navigation = [
    {
      section: "COMMAND",
      items: [
        {
          id: "overview",
          label: "Overview",
          icon: LayoutDashboard,
        },
        {
          id: "incidents",
          label: "Incidents",
          icon: AlertTriangle,
        },
        {
          id: "map",
          label: "Live Map",
          icon: Map,
        },
      ],
    },

    {
      section: "OPERATIONS",
      items: [
        {
          id: "network",
          label: "Network",
          icon: Radio,
        },
        {
          id: "teams",
          label: "Response Teams",
          icon: Users,
        },
      ],
    },

    {
      section: "ANALYTICS",
      items: [
        {
          id: "statistics",
          label: "Statistics",
          icon: BarChart3,
        },
      ],
    },

    {
      section: "SYSTEM",
      items: [
        {
          id: "settings",
          label: "Settings",
          icon: Settings,
        },
      ],
    },
  ];

  return (
    <aside
      className="
        flex
        flex-col
        shrink-0
        w-[72px]
        lg:w-[230px]
        h-screen
        overflow-hidden
        bg-[#090d14]
        border-r
        border-white/8
        transition-all
        duration-300
      "
    >
      {/* =====================================================
          BRAND
          ===================================================== */}

      <div
        className="
          flex
          items-center
          justify-center
          lg:justify-start
          w-full
          h-[75px]
          shrink-0
          px-0
          lg:px-4
          border-b
          border-[#202a35]
        "
      >
        {/* LOGO */}

        <div
          className="
            flex
            h-10
            w-10
            shrink-0
            items-center
            justify-center
            rounded-xl
            border
            border-red-500/30
            bg-[#111820]
            shadow-[0_0_18px_rgba(239,68,68,0.08)]
          "
        >
          <Layers3 size={21} strokeWidth={1.8} className="text-red-400" />
        </div>

        {/* BRAND TEXT */}

        <div
          className="
            hidden
            lg:block
            min-w-0
            ml-3
          "
        >
          <div
            className="
              text-[16px]
              font-bold
              leading-none
              tracking-tight
              text-white
              whitespace-nowrap
            "
          >
            RavenRescue
          </div>

          <div
            className="
              mt-1
              text-[8px]
              font-medium
              uppercase
              leading-[1.2]
              tracking-[0.14em]
              text-gray-500
            "
          >
            Offline Emergency
            <br />
            Network
          </div>
        </div>
      </div>

      {/* =====================================================
          NAVIGATION
          ===================================================== */}

      <div
        className="
          flex-1
          min-h-0
          overflow-y-auto
          overflow-x-hidden
          p-2
          lg:p-3
        "
      >
        {navigation.map((group) => (
          <div key={group.section} className="mb-4 lg:mb-5">
            {/* SECTION TITLE */}

            <p
              className="
                hidden
                lg:block
                px-3
                mb-2
                text-[8px]
                font-black
                tracking-[0.2em]
                text-gray-700
                whitespace-nowrap
              "
            >
              {group.section}
            </p>

            {/* NAV ITEMS */}

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                const active = activePage === item.id;

                return (
                  <button
                    key={item.id}
                    onClick={() => setActivePage(item.id)}
                    title={item.label}
                    className={`
                      w-full
                      h-10
                      flex
                      items-center
                      justify-center
                      lg:justify-start
                      gap-3
                      px-0
                      lg:px-3
                      rounded-xl
                      text-left
                      transition-all
                      overflow-hidden

                      ${
                        active
                          ? "bg-red-500/10 text-white"
                          : "text-gray-500 hover:text-gray-200 hover:bg-white/[0.03]"
                      }
                    `}
                  >
                    <Icon
                      size={16}
                      className={`
                        shrink-0
                        ${active ? "text-red-400" : "text-gray-600"}
                      `}
                    />

                    {/* LABEL */}

                    <span
                      className="
                        hidden
                        lg:block
                        min-w-0
                        truncate
                        text-xs
                        font-semibold
                        whitespace-nowrap
                      "
                    >
                      {item.label}
                    </span>

                    {/* LIVE */}

                    {item.id === "incidents" && (
                      <span
                        className="
                          hidden
                          lg:inline-flex
                          ml-auto
                          shrink-0
                          text-[8px]
                          px-1.5
                          py-0.5
                          rounded
                          bg-red-500/10
                          text-red-400
                          font-bold
                        "
                      >
                        LIVE
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* =====================================================
          SYSTEM STATUS
          ===================================================== */}

      <div
        className="
          shrink-0
          w-full
          p-2
          lg:p-3
        "
      >
        <div
          className="
            w-full
            rounded-xl
            border
            border-green-500/10
            bg-green-500/[0.025]
            p-2
            lg:p-3
            overflow-hidden
          "
        >
          <div
            className="
              flex
              items-center
              justify-center
              lg:justify-start
              gap-2
            "
          >
            <span
              className="
                w-2
                h-2
                shrink-0
                rounded-full
                bg-green-400
                animate-pulse
              "
            />

            <span
              className="
                hidden
                lg:block
                whitespace-nowrap
                text-[9px]
                font-bold
                tracking-widest
                text-green-400
              "
            >
              SYSTEM OPERATIONAL
            </span>
          </div>

          <p
            className="
              hidden
              lg:block
              text-[9px]
              text-gray-600
              mt-2
              whitespace-nowrap
            "
          >
            Internet connection not required
          </p>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
