// const activities = [
//   {
//     time: "12:42:18",
//     title: "Critical SOS received",
//     detail: "Medical emergency • RR-1425",
//     type: "critical",
//   },

//   {
//     time: "12:41:52",
//     title: "Incident acknowledged",
//     detail: "RR-1424 • Block B",
//     type: "normal",
//   },

//   {
//     time: "12:40:26",
//     title: "Response team dispatched",
//     detail: "Team Alpha → Workshop",
//     type: "normal",
//   },

//   {
//     time: "12:39:18",
//     title: "Gateway packet received",
//     detail: "Node 02 • 248 ms",
//     type: "normal",
//   },
// ];

// export default function ActivityFeed() {
//   return (
//     <div>
//       <div className="text-sm font-semibold">Live Activity</div>

//       <div className="text-[10px] text-gray-600 mt-1 mb-4">System events</div>

//       <div className="space-y-4">
//         {activities.map((activity, index) => (
//           <div key={index} className="flex gap-3">
//             <div className="flex flex-col items-center">
//               <span
//                 className={`
//                   mt-1
//                   w-2
//                   h-2
//                   rounded-full
//                   ${
//                     activity.type === "critical"
//                       ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]"
//                       : "bg-green-500"
//                   }
//                 `}
//               />

//               {index !== activities.length - 1 && (
//                 <div className="w-px flex-1 bg-[#202a35] mt-2" />
//               )}
//             </div>

//             <div className="pb-2">
//               <div className="text-xs text-gray-300">{activity.title}</div>

//               <div className="text-[9px] text-gray-600 mt-1">
//                 {activity.detail}
//               </div>

//               <div className="text-[8px] text-gray-700 font-mono mt-1">
//                 {activity.time}
//               </div>
//             </div>
//           </div>
//         ))}
//       </div>
//     </div>
//   );
// }

import { Activity, CheckCircle2, Radio, Truck } from "lucide-react";

function getActivityIcon(type) {
  switch (type) {
    case "sos":
      return <Radio size={16} />;

    case "acknowledged":
      return <CheckCircle2 size={16} />;

    case "dispatched":
      return <Truck size={16} />;

    case "resolved":
      return <CheckCircle2 size={16} />;

    default:
      return <Activity size={16} />;
  }
}

export default function ActivityFeed({ activities = [] }) {
  return (
    <div className="rounded-xl border border-[#202a35] bg-[#0b1017] p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Activity Feed</h2>

          <p className="text-xs text-gray-500 mt-1">Live incident activity</p>
        </div>

        <div className="flex items-center gap-2 text-xs text-green-400">
          <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
          LIVE
        </div>
      </div>

      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
        {activities.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-500">
            No activity yet
          </div>
        ) : (
          activities.map((activity) => (
            <div
              key={activity.id}
              className="flex gap-3 rounded-lg border border-[#18212b] bg-[#0e141c] p-3 transition hover:border-[#2b3948]"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#151d27] text-gray-300">
                {getActivityIcon(activity.type)}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs text-gray-200">{activity.message}</p>

                  <span className="shrink-0 text-[10px] text-gray-500">
                    {activity.time}
                  </span>
                </div>

                {activity.incidentId && (
                  <p className="mt-1 text-[10px] text-gray-500">
                    Incident {activity.incidentId}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
