import EmergencyMap from "../components/map/EmergencyMap";

export default function MapPage({ incidents }) {
  return (
    <main className="flex-1 min-h-0 overflow-hidden bg-[#070a0f] p-6">
      <div className="h-full flex flex-col gap-4">
        <div>
          <div className="text-xs text-gray-500 uppercase tracking-widest">
            Command
          </div>

          <h1 className="text-xl font-semibold mt-1">Live Map</h1>
        </div>

        <div className="flex-1 min-h-0">
          <EmergencyMap incidents={incidents} />
        </div>
      </div>
    </main>
  );
}
