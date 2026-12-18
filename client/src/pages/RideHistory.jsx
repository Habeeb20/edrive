



// // client/src/pages/RideHistory.jsx : "My rides" (client) and "Trips" (driver)
// import { useEffect, useState } from "react";
// import { Car, ChevronRight, Plane } from "lucide-react";
// import { api } from "../api.js";
// import { useAuth } from "../App.jsx";
// import RideDetail from "../components/RideDetails.jsx";
// import { RideStatus, fmtDate, fmtTime, naira } from "../components/rideUi.jsx";

// const SERVICES = [["", "All services"], ["ride", "Rides"], ["airport", "Airport pickups"]];
// const FILTERS = [["", "All"], ["completed", "Completed"], ["cancelled", "Cancelled"], ["in_progress", "In progress"]];

// const Stat = ({ label, value }) => (
//   <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
//     <p className="text-xs text-slate-500">{label}</p>
//     <p className="mt-1 text-xl font-extrabold text-slate-900">{value}</p>
//   </div>
// );

// export default function RideHistory() {
//   const { user } = useAuth();
//   const isDriver = user.role === "driver";

//   const [status, setStatus] = useState("");
//   const [service, setService] = useState("");
//   const [data, setData] = useState({ rides: [], page: 1, pages: 1, summary: null });
//   const [loading, setLoading] = useState(true);
//   const [err, setErr] = useState("");
//   const [open, setOpen] = useState(null);

//   const load = async (page = 1) => {
//     setLoading(true);
//     setErr("");
//     try {
//       const d = await api(`/trips?page=${page}${status ? `&status=${status}` : ""}${service ? `&serviceType=${service}` : ""}`);
//       setData((cur) => ({ ...d, rides: page > 1 ? [...cur.rides, ...d.rides] : d.rides }));
//     } catch (x) {
//       setErr(x.message);
//     }
//     setLoading(false);
//   };
//   useEffect(() => { load(1); }, [status, service]);

//   const s = data.summary;

//   return (
//     <div className="space-y-6">
//       {s && (
//         <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
//           <Stat label="Trips" value={s.trips} />
//           <Stat label="Completed" value={s.completed} />
//           <Stat label="Cancelled" value={s.cancelled} />
//           <Stat label={isDriver ? "Total earned" : "Total spent"} value={naira(s.amount)} />
//           <Stat label="Distance" value={`${Math.round(s.distance)} km`} />
//           <Stat label="Your rating" value={s.rating ? `★ ${Number(s.rating).toFixed(1)}` : "New"} />
//         </div>
//       )}

//       <div className="flex flex-wrap gap-2">
//         {FILTERS.map(([v, l]) => (
//           <button key={v} onClick={() => setStatus(v)}
//             className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${status === v ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white"}`}>
//             {l}
//           </button>
//         ))}
//       </div>

//       <div className="flex flex-wrap gap-2">
//         {SERVICES.map(([v, l]) => (
//           <button key={v} onClick={() => setService(v)}
//             className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${service === v ? "border-sky-600 bg-sky-600 text-white" : "border-slate-200 bg-white"}`}>
//             {l}
//           </button>
//         ))}
//       </div>

//       {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

//       {!loading && !data.rides.length && (
//         <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
//           <Car size={40} className="mb-3 text-brand-600" />
//           <p className="font-bold text-slate-900">No trips here yet</p>
//           <p className="max-w-xs text-sm text-slate-500">{isDriver ? "Trips you complete will be listed here." : "Rides you book will be listed here."}</p>
//         </div>
//       )}

//       <ul className="space-y-3">
//         {data.rides.map((r) => {
//           const other = isDriver ? r.client : r.driver;
//           return (
//             <li key={r._id}>
//               <button onClick={() => setOpen(r._id)} className="flex w-full items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:border-brand-200 hover:shadow-md">
//                 <div className="hidden w-24 shrink-0 text-sm sm:block">
//                   <p className="font-bold text-slate-900">{fmtDate(r.createdAt)}</p>
//                   <p className="text-slate-500">{fmtTime(r.createdAt)}</p>
//                 </div>
//                 <div className="min-w-0 flex-1 text-sm">
//                   {r.serviceType === "airport" && <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700"><Plane size={11} /> Airport pickup</span>}
//                   <p className="truncate"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-brand-600" />{r.pickupAddress}</p>
//                   <p className="truncate"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-red-500" />{r.destinationAddress}</p>
//                   <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
//                     <span className="sm:hidden">{fmtDate(r.createdAt)} ·</span>
//                     {other ? `${other.firstName} ${other.lastName}` : "No driver yet"} · {r.distance} km
//                   </p>
//                 </div>
//                 <div className="shrink-0 text-right">
//                   <p className="text-lg font-extrabold text-slate-900">{naira(r.finalPrice ?? r.calculatedPrice)}</p>
//                   <RideStatus status={r.status} />
//                 </div>
//                 <ChevronRight size={18} className="shrink-0 text-slate-300" />
//               </button>
//             </li>
//           );
//         })}
//       </ul>

//       {loading && <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />}
//       {!loading && data.page < data.pages && (
//         <button className="btn-ghost mx-auto" onClick={() => load(data.page + 1)}>Load more</button>
//       )}

//       {open && <RideDetail rideId={open} role={user.role} onClose={() => setOpen(null)} />}
//     </div>
//   );
// }




// client/src/pages/RideHistory.jsx : "My rides" (client) and "Trips" (driver)
import { useEffect, useState } from "react";
import { Car, ChevronRight, Plane } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import RideDetail from "../components/RideDetails.jsx";
import { RideStatus, fmtDate, fmtTime, naira } from "../components/rideUi.jsx";

const SERVICES = [["", "All services"], ["ride", "Rides"], ["airport", "Airport pickups"], ["student", "Student rides"]];
const FILTERS = [["", "All"], ["completed", "Completed"], ["cancelled", "Cancelled"], ["in_progress", "In progress"]];

const Stat = ({ label, value }) => (
  <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
    <p className="text-xs text-slate-500">{label}</p>
    <p className="mt-1 text-xl font-extrabold text-slate-900">{value}</p>
  </div>
);

export default function RideHistory() {
  const { user } = useAuth();
  const isDriver = user.role === "driver";

  const [status, setStatus] = useState("");
  const [service, setService] = useState("");
  const [data, setData] = useState({ rides: [], page: 1, pages: 1, summary: null });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);

  const load = async (page = 1) => {
    setLoading(true);
    setErr("");
    try {
      const d = await api(`/trips?page=${page}${status ? `&status=${status}` : ""}${service === "student" ? "&student=1" : service ? `&serviceType=${service}` : ""}`);
      setData((cur) => ({ ...d, rides: page > 1 ? [...cur.rides, ...d.rides] : d.rides }));
    } catch (x) {
      setErr(x.message);
    }
    setLoading(false);
  };
  useEffect(() => { load(1); }, [status, service]);

  const s = data.summary;

  return (
    <div className="space-y-6">
      {s && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Stat label="Trips" value={s.trips} />
          <Stat label="Completed" value={s.completed} />
          <Stat label="Cancelled" value={s.cancelled} />
          <Stat label={isDriver ? "Total earned" : "Total spent"} value={naira(s.amount)} />
          <Stat label="Distance" value={`${Math.round(s.distance)} km`} />
          <Stat label="Your rating" value={s.rating ? `★ ${Number(s.rating).toFixed(1)}` : "New"} />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([v, l]) => (
          <button key={v} onClick={() => setStatus(v)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${status === v ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white"}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {SERVICES.map(([v, l]) => (
          <button key={v} onClick={() => setService(v)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${service === v ? "border-sky-600 bg-sky-600 text-white" : "border-slate-200 bg-white"}`}>
            {l}
          </button>
        ))}
      </div>

      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

      {!loading && !data.rides.length && (
        <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
          <Car size={40} className="mb-3 text-brand-600" />
          <p className="font-bold text-slate-900">No trips here yet</p>
          <p className="max-w-xs text-sm text-slate-500">{isDriver ? "Trips you complete will be listed here." : "Rides you book will be listed here."}</p>
        </div>
      )}

      <ul className="space-y-3">
        {data.rides.map((r) => {
          const other = isDriver ? r.client : r.driver;
          return (
            <li key={r._id}>
              <button onClick={() => setOpen(r._id)} className="flex w-full items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:border-brand-200 hover:shadow-md">
                <div className="hidden w-24 shrink-0 text-sm sm:block">
                  <p className="font-bold text-slate-900">{fmtDate(r.createdAt)}</p>
                  <p className="text-slate-500">{fmtTime(r.createdAt)}</p>
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  {r.serviceType === "airport" && <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700"><Plane size={11} /> Airport pickup</span>}
                  {r.isStudent && <span className="mb-1 ml-1 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700">🎓 Student</span>}
                  <p className="truncate"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-brand-600" />{r.pickupAddress}</p>
                  <p className="truncate"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-red-500" />{r.destinationAddress}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <span className="sm:hidden">{fmtDate(r.createdAt)} ·</span>
                    {other ? `${other.firstName} ${other.lastName}` : "No driver yet"} · {r.distance} km
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-lg font-extrabold text-slate-900">{naira(r.finalPrice ?? r.calculatedPrice)}</p>
                  <RideStatus status={r.status} />
                </div>
                <ChevronRight size={18} className="shrink-0 text-slate-300" />
              </button>
            </li>
          );
        })}
      </ul>

      {loading && <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />}
      {!loading && data.page < data.pages && (
        <button className="btn-ghost mx-auto" onClick={() => load(data.page + 1)}>Load more</button>
      )}

      {open && <RideDetail rideId={open} role={user.role} onClose={() => setOpen(null)} />}
    </div>
  );
}