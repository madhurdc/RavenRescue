import NetworkCard from "../components/dashboard/NetworkCard";

export default function Network() {
  return (
    <main className="flex-1 overflow-y-auto bg-[#070a0f]">
      <div className="p-6 space-y-6">
        {/* PAGE HEADER */}
        <div>
          <div className="text-xs text-gray-500 uppercase tracking-widest">
            Operations
          </div>

          <h1 className="text-xl font-semibold mt-1">Network</h1>

          <p className="text-xs text-gray-600 mt-2">
            RavenRescue mesh and communication status.
          </p>
        </div>

        {/* NETWORK INTELLIGENCE */}
        <section
          className="
            grid
            grid-cols-1
            lg:grid-cols-2
            2xl:grid-cols-4
            gap-4
          "
        >
          <NetworkCard type="gateway" />
          <NetworkCard type="mesh" />
          <NetworkCard type="serial" />
          <NetworkCard type="database" />
        </section>
      </div>
    </main>
  );
}
