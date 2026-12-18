


// // client/src/components/ActiveRideDock.jsx : floating bottom-right card while a ride is active; lets the user reopen or cancel it from any tab
// import { useCallback, useEffect, useState } from "react";
// import { Car, Loader2 } from "lucide-react";
// import { api } from "../api.js";
// import { getSocket } from "../socket.js";
// import { useAuth } from "../App.jsx";

// const EVENTS = ["ride:driver_response", "ride:assigned", "ride:started", "ride:completed", "ride:cancelled", "ride:offer_declined"];
// const COPY = {
//   pending: ["Looking for a driver…", "Nearby drivers can see your request."],
//   negotiating: ["Drivers are replying", "Review their offers and pick one."],
//   assigned: ["Your ride is confirmed", "Open it to chat, call or track."],
//   in_progress: ["Ride in progress", "Open it to follow the trip."],
// };

// export default function ActiveRideDock({ tab, goTo }) {
//   const { user } = useAuth();
//   const isClient = user.role === "client";
//   const isDriver = user.role === "driver";
//   const homes = isClient ? ["book", "airport"] : ["drive"]; // tabs where the live ride is already shown

//   const [ride, setRide] = useState(null);
//   const [confirming, setConfirming] = useState(false);
//   const [err, setErr] = useState("");

//   const load = useCallback(() => api("/rides/active").then((d) => setRide(d.ride)).catch(() => {}), []);

//   useEffect(() => {
//     if (!isClient && !isDriver) return;
//     const s = getSocket();
//     load();
//     EVENTS.forEach((e) => s.on(e, load));
//     window.addEventListener("edrive:ride", load); // fired by BookRide right after a ride is created
//     return () => {
//       EVENTS.forEach((e) => s.off(e, load));
//       window.removeEventListener("edrive:ride", load);
//     };
//   }, [load, isClient, isDriver]);

//   // Hide when the ride is already on screen, or when there is nothing to show (drivers only see confirmed rides)
//   if (!ride || homes.includes(tab) || !COPY[ride.status]) return null;
//   if (isDriver && !["assigned", "in_progress"].includes(ride.status)) return null;

//   const offers = ride.driverInteractions?.filter((i) => i.action !== "rejected").length || 0;
//   const canCancel = ["pending", "negotiating", "assigned"].includes(ride.status);
//   const [title, hint] = COPY[ride.status];
//   const searching = ["pending", "negotiating"].includes(ride.status);

//   const cancel = async () => {
//     try {
//       await api(`/rides/${ride._id}/cancel`, { method: "POST", body: { reason: "Cancelled from dashboard" } });
//       setRide(null);
//       setConfirming(false);
//     } catch (x) {
//       setErr(x.message);
//     }
//   };

//   return (
//     <aside role="status" className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-xs rounded-2xl border border-brand-200 bg-white p-4 shadow-2xl">
//       <div className="flex items-start gap-3">
//         <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
//           {searching ? <Loader2 className="motion-safe:animate-spin" size={20} /> : <Car size={20} />}
//         </span>
//         <div className="min-w-0">
//           <p className="font-bold text-slate-900">{title}</p>
//           <p className="text-sm text-slate-500">{hint}</p>
//           {isClient && offers > 0 && searching && <p className="mt-1 text-sm font-bold text-brand-700">{offers} driver{offers > 1 && "s"} responded</p>}
//         </div>
//       </div>

//       {err && <p role="alert" className="mt-2 text-xs text-red-600">{err}</p>}

//       <div className="mt-3 flex gap-2">
//         <button className="btn flex-1 !py-2" onClick={() => goTo(ride.serviceType === "airport" ? "airport" : homes[0])}>{searching && offers ? "View offers" : "Open"}</button>
//         {canCancel && !confirming && (
//           <button className="btn-ghost flex-1 !py-2" onClick={() => setConfirming(true)}>Cancel</button>
//         )}
//         {confirming && (
//           <button className="btn flex-1 !bg-red-600 !py-2" onClick={cancel}>Confirm cancel</button>
//         )}
//       </div>
//     </aside>
//   );
// }











// client/src/components/ActiveRideDock.jsx : floating bottom-right card while a ride is active; lets the user reopen or cancel it from any tab
import { useCallback, useEffect, useState } from "react";
import { Car, Loader2 } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";

const EVENTS = ["ride:driver_response", "ride:assigned", "ride:started", "ride:completed", "ride:cancelled", "ride:offer_declined"];
const COPY = {
  pending: ["Looking for a driver…", "Nearby drivers can see your request."],
  negotiating: ["Drivers are replying", "Review their offers and pick one."],
  assigned: ["Your ride is confirmed", "Open it to chat, call or track."],
  in_progress: ["Ride in progress", "Open it to follow the trip."],
};

export default function ActiveRideDock({ tab, goTo }) {
  const { user } = useAuth();
  const isClient = user.role === "client";
  const isDriver = user.role === "driver";
  const homes = isClient ? ["book", "airport", "student"] : ["drive"]; // tabs where the live ride is already shown

  const [ride, setRide] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(() => api("/rides/active").then((d) => setRide(d.ride)).catch(() => {}), []);

  useEffect(() => {
    if (!isClient && !isDriver) return;
    const s = getSocket();
    load();
    EVENTS.forEach((e) => s.on(e, load));
    window.addEventListener("edrive:ride", load); // fired by BookRide right after a ride is created
    return () => {
      EVENTS.forEach((e) => s.off(e, load));
      window.removeEventListener("edrive:ride", load);
    };
  }, [load, isClient, isDriver]);

  // Hide when the ride is already on screen, or when there is nothing to show (drivers only see confirmed rides)
  if (!ride || homes.includes(tab) || !COPY[ride.status]) return null;
  if (isDriver && !["assigned", "in_progress"].includes(ride.status)) return null;

  const offers = ride.driverInteractions?.filter((i) => i.action !== "rejected").length || 0;
  const canCancel = ["pending", "negotiating", "assigned"].includes(ride.status);
  const [title, hint] = COPY[ride.status];
  const searching = ["pending", "negotiating"].includes(ride.status);

  const cancel = async () => {
    try {
      await api(`/rides/${ride._id}/cancel`, { method: "POST", body: { reason: "Cancelled from dashboard" } });
      setRide(null);
      setConfirming(false);
    } catch (x) {
      setErr(x.message);
    }
  };

  return (
    <aside role="status" className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-xs rounded-2xl border border-brand-200 bg-white p-4 shadow-2xl">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
          {searching ? <Loader2 className="motion-safe:animate-spin" size={20} /> : <Car size={20} />}
        </span>
        <div className="min-w-0">
          <p className="font-bold text-slate-900">{title}</p>
          <p className="text-sm text-slate-500">{hint}</p>
          {isClient && offers > 0 && searching && <p className="mt-1 text-sm font-bold text-brand-700">{offers} driver{offers > 1 && "s"} responded</p>}
        </div>
      </div>

      {err && <p role="alert" className="mt-2 text-xs text-red-600">{err}</p>}

      <div className="mt-3 flex gap-2">
        <button className="btn flex-1 !py-2" onClick={() => goTo(ride.serviceType === "airport" ? "airport" : ride.isStudent ? "student" : homes[0])}>{searching && offers ? "View offers" : "Open"}</button>
        {canCancel && !confirming && (
          <button className="btn-ghost flex-1 !py-2" onClick={() => setConfirming(true)}>Cancel</button>
        )}
        {confirming && (
          <button className="btn flex-1 !bg-red-600 !py-2" onClick={cancel}>Confirm cancel</button>
        )}
      </div>
    </aside>
  );
}