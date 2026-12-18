// // client/src/pages/DriverConsole.jsx
// import { useEffect, useState } from "react";
// import { MapPin, Plane, RefreshCw, Users, Wallet } from "lucide-react";
// import { api } from "../api.js";
// import { useAuth } from "../App.jsx";
// import { useDriver } from "../context/DriverContext.jsx";
// import { Field, Err } from "../components/ui.jsx";
// import RideTrack from "../components/RideTrack.jsx";
// import PartyCard from "../components/PartyCard.jsx";
// import { ZoomPhoto } from "../components/PhotoViewer.jsx";

// const RIDE_TYPES = ["economy", "premium", "shared"];

// /* ---------- Ride-type approval request ---------- */
// function TypeRequest() {
//   const { user, setUser } = useAuth();
//   const rq = user.rideTypeRequest;
//   const [types, setTypes] = useState([]);
//   const [reason, setReason] = useState("");
//   const [photo, setPhoto] = useState();
//   const [err, setErr] = useState("");

//   const toggleType = (t) => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t]);

//   const send = async (e) => {
//     e.preventDefault();
//     const fd = new FormData();
//     fd.append("types", types.join(","));
//     fd.append("reason", reason);
//     fd.append("vehiclePhoto", photo);
//     try {
//       const d = await api("/drivers/ride-type-request", { method: "POST", form: fd });
//       setUser({ ...user, rideTypeRequest: d.rideTypeRequest });
//     } catch (x) {
//       setErr(x.message);
//     }
//   };

//   if (rq?.status === "pending") {
//     return <div className="rounded-2xl bg-amber-50 p-5 text-sm">Your ride-type request is with the admin. You will be notified once it is reviewed.</div>;
//   }

//   return (
//     <form onSubmit={send} className="rounded-2xl bg-white p-6 shadow-sm">
//       <h3 className="font-bold">Choose the rides you want to receive</h3>
//       {rq?.status === "rejected" && <p className="mt-1 text-sm text-red-600">Last request was rejected: {rq.adminNote}</p>}
//       <Err msg={err} />
//       <div className="my-3 flex gap-2">
//         {RIDE_TYPES.map((t) => (
//           <button type="button" key={t} onClick={() => toggleType(t)}
//             className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${types.includes(t) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200"}`}>
//             {t}
//           </button>
//         ))}
//       </div>
//       <Field label="Why should you get these ride types?">
//         <textarea required className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
//       </Field>
//       <Field label="Photo of your vehicle">
//         <input required type="file" accept="image/*" className="input" onChange={(e) => setPhoto(e.target.files[0])} />
//       </Field>
//       <button className="btn" disabled={!types.length}>Submit for approval</button>
//     </form>
//   );
// }

// /* ---------- Live status: explains exactly why no ride is showing ---------- */
// const explain = (d) => {
//   if (!d) return "Checking for ride requests…";
//   if (d.blocked) return d.blocked;
//   if (!d.registered) return "The server does not see you as online yet. Reconnecting…";
//   if (!d.open) return "No open ride requests right now. New ones appear here instantly.";
//   const parts = [];
//   if (d.wrongType) parts.push(`${d.wrongType} need a ride type you are not approved for`);
//   if (d.wrongRole) parts.push(`${d.wrongRole} are airport pickups (add the Airport role, and your airport base if you set one, in Profile)`);
//   if (d.tooFar) parts.push(`${d.tooFar} are more than ${d.radiusKm} km from you`);
//   return parts.length ? `${d.open} open request(s), but ${parts.join(" and ")}.` : "";
// };

// function Status({ connected, diag, onRefresh }) {
//   const Item = ({ label, ok, value }) => (
//     <div className="min-w-0">
//       <p className="text-xs text-slate-500">{label}</p>
//       <p className={`truncate text-sm font-bold ${ok === false ? "text-red-600" : ok ? "text-brand-700" : "text-slate-800"}`}>{value}</p>
//     </div>
//   );
//   return (
//     <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
//       <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
//         <Item label="Connection" ok={connected} value={connected ? "Live" : "Disconnected"} />
//         <Item label="Server sees you" ok={!!diag?.registered} value={diag?.registered ? "Online" : "Not yet"} />
//         <Item label="Approved rides" ok={!!diag?.types?.length} value={diag?.types?.join(", ") || "None"} />
//         <Item label="Search radius" value={diag ? `${diag.radiusKm} km` : "…"} />
//       </div>
//       <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
//         <p className="text-sm text-slate-600">{explain(diag)}</p>
//         <button onClick={onRefresh} className="btn-ghost !px-3 !py-1.5" aria-label="Refresh ride requests"><RefreshCw size={14} /></button>
//       </div>
//     </div>
//   );
// }

// /* ---------- Driver console ---------- */
// export default function DriverConsole() {
//   const { user, setUser } = useAuth();
//   const { online, connected, requests, activeId, setActiveId, error, setError, diag, refresh, goOnline, goOffline, markSent, removeRequest } = useDriver();
//   const [offer, setOffer] = useState({});

//   // Refresh the profile so an admin approval shows up without a manual page refresh
//   useEffect(() => { api("/users/me").then((d) => setUser(d.user)).catch(() => {}); }, []);

//   const respond = async (r, action) => {
//     try {
//       await api(`/rides/${r._id}/respond`, { method: "POST", body: { action, offeredPrice: offer[r._id], message: "" } });
//       action === "rejected" ? removeRequest(r._id) : markSent(r._id, action);
//     } catch (x) {
//       setError(x.message);
//     }
//   };

//   if (!user.livenessVerified) {
//     return (
//       <div className="rounded-2xl bg-brand-50 p-8 text-center">
//         <p className="font-bold">Face liveness check required</p>
//         <a className="btn mt-3" href="/dashboard?tab=profile">Go to Profile</a>
//       </div>
//     );
//   }

//   if (activeId) return <RideTrack rideId={activeId} onDone={() => setActiveId(null)} />;

//   return (
//     <div className="space-y-5">
//       {user.rideTypeRequest?.status !== "approved" && <TypeRequest />}

//       {user.forcedOffline && (
//         <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
//           You have been set offline by admin{user.offlineReason ? `: ${user.offlineReason}` : "."} Clear your weekly dues to be reactivated.
//         </p>
//       )}
//       <Err msg={error} />

//       <button
//         onClick={online ? goOffline : goOnline}
//         disabled={user.forcedOffline}
//         className={`w-full rounded-2xl p-5 text-lg font-extrabold disabled:opacity-50 ${online ? "bg-brand-600 text-white" : "bg-white text-slate-700 shadow-sm"}`}
//       >
//         {online ? "You are online. Tap to go offline" : "Go online"}
//       </button>

//       {online && <Status connected={connected} diag={diag} onRefresh={refresh} />}

//       {requests.map((r) => (
//         <div key={r._id} className="rounded-2xl border-2 border-brand-200 bg-white p-5 shadow-sm">
//           <div className="mb-3 flex items-center justify-between gap-3">
//             <div>
//               {r.serviceType === "airport" && (
//                 <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700">
//                   <Plane size={12} /> Airport pickup · {r.airport?.name}
//                 </span>
//               )}
//               <p className="text-sm font-semibold text-slate-500">{r.pickupDistanceKm} km from you</p>
//             </div>
//             <p className="text-2xl font-extrabold text-brand-700">₦{(r.desiredPrice || r.calculatedPrice).toLocaleString()}</p>
//           </div>

//           <PartyCard person={r.client} role="client" />

//           <p className="mt-3 flex gap-2 text-sm"><MapPin size={16} className="shrink-0 text-brand-600" />{r.pickupAddress}</p>
//           <p className="flex gap-2 text-sm"><MapPin size={16} className="shrink-0 text-red-500" />{r.destinationAddress}</p>

//           <p className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
//             <span>{r.distance} km · ~{r.durationMin} min</span>
//             <span className="flex items-center gap-1"><Users size={14} />{r.passengerNum}</span>
//             <span>{r.rideOption}</span>
//             <span className="flex items-center gap-1"><Wallet size={14} />{r.paymentMethod}</span>
//           </p>

//           {r.bookingFor?.isForSomeoneElse && (
//             <div className="mt-3 flex items-center gap-3 rounded-xl bg-amber-50 p-3 text-sm">
//               <ZoomPhoto src={r.bookingFor.picture} alt={r.bookingFor.name} caption={r.bookingFor.name} className="h-14 w-14 shrink-0 rounded-full bg-amber-100 font-bold">{r.bookingFor.name[0]}</ZoomPhoto>
//               <p>Booked for <b>{r.bookingFor.name}</b> ({r.bookingFor.relationship}) · {r.bookingFor.phoneNumber} · paid by {r.bookingFor.whoPays}</p>
//             </div>
//           )}

//           {r.sent ? (
//             <p className="mt-3 text-sm font-semibold text-brand-700">{r.sent === "accepted" ? "Accepted" : "Offer sent"}. Waiting for the rider's choice…</p>
//           ) : (
//             <div className="mt-4 flex flex-wrap items-center gap-2">
//               <button className="btn !py-2" onClick={() => respond(r, "accepted")}>Accept</button>
//               <button className="btn-ghost !py-2" onClick={() => respond(r, "rejected")}>Reject</button>
//               <input type="number" placeholder="Counter price" className="input !w-36 !py-2" value={offer[r._id] || ""} onChange={(e) => setOffer({ ...offer, [r._id]: e.target.value })} />
//               <button className="btn-ghost !py-2" disabled={!offer[r._id]} onClick={() => respond(r, "negotiated")}>Negotiate</button>
//             </div>
//           )}
//         </div>
//       ))}
//     </div>
//   );
// }

// client/src/pages/DriverConsole.jsx
import { useEffect, useState } from "react";
import { GraduationCap, MapPin, Plane, RefreshCw, Users, Wallet } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import { useDriver } from "../context/DriverContext.jsx";
import { Field, Err } from "../components/ui.jsx";
import RideTrack from "../components/RideTrack.jsx";
import PartyCard from "../components/PartyCard.jsx";
import StudentCard from "../components/StudentCard.jsx";
import { ZoomPhoto } from "../components/PhotoViewer.jsx";

const RIDE_TYPES = ["economy", "premium", "shared"];

/* ---------- Ride-type approval request ---------- */
function TypeRequest() {
  const { user, setUser } = useAuth();
  const rq = user.rideTypeRequest;
  const [types, setTypes] = useState([]);
  const [reason, setReason] = useState("");
  const [photo, setPhoto] = useState();
  const [err, setErr] = useState("");

  const toggleType = (t) => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t]);

  const send = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("types", types.join(","));
    fd.append("reason", reason);
    fd.append("vehiclePhoto", photo);
    try {
      const d = await api("/drivers/ride-type-request", { method: "POST", form: fd });
      setUser({ ...user, rideTypeRequest: d.rideTypeRequest });
    } catch (x) {
      setErr(x.message);
    }
  };

  if (rq?.status === "pending") {
    return <div className="rounded-2xl bg-amber-50 p-5 text-sm">Your ride-type request is with the admin. You will be notified once it is reviewed.</div>;
  }

  return (
    <form onSubmit={send} className="rounded-2xl bg-white p-6 shadow-sm">
      <h3 className="font-bold">Choose the rides you want to receive</h3>
      {rq?.status === "rejected" && <p className="mt-1 text-sm text-red-600">Last request was rejected: {rq.adminNote}</p>}
      <Err msg={err} />
      <div className="my-3 flex gap-2">
        {RIDE_TYPES.map((t) => (
          <button type="button" key={t} onClick={() => toggleType(t)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${types.includes(t) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200"}`}>
            {t}
          </button>
        ))}
      </div>
      <Field label="Why should you get these ride types?">
        <textarea required className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <Field label="Photo of your vehicle">
        <input required type="file" accept="image/*" className="input" onChange={(e) => setPhoto(e.target.files[0])} />
      </Field>
      <button className="btn" disabled={!types.length}>Submit for approval</button>
    </form>
  );
}

/* ---------- Live status: explains exactly why no ride is showing ---------- */
const explain = (d) => {
  if (!d) return "Checking for ride requests…";
  if (d.blocked) return d.blocked;
  if (!d.registered) return "The server does not see you as online yet. Reconnecting…";
  if (!d.open) return "No open ride requests right now. New ones appear here instantly.";
  const parts = [];
  if (d.wrongType) parts.push(`${d.wrongType} need a ride type you are not approved for`);
  if (d.wrongRole) parts.push(`${d.wrongRole} are airport pickups (add the Airport role, and your airport base if you set one, in Profile)`);
  if (d.tooFar) parts.push(`${d.tooFar} are more than ${d.radiusKm} km from you`);
  return parts.length ? `${d.open} open request(s), but ${parts.join(" and ")}.` : "";
};

function Status({ connected, diag, onRefresh }) {
  const Item = ({ label, ok, value }) => (
    <div className="min-w-0">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`truncate text-sm font-bold ${ok === false ? "text-red-600" : ok ? "text-brand-700" : "text-slate-800"}`}>{value}</p>
    </div>
  );
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Item label="Connection" ok={connected} value={connected ? "Live" : "Disconnected"} />
        <Item label="Server sees you" ok={!!diag?.registered} value={diag?.registered ? "Online" : "Not yet"} />
        <Item label="Approved rides" ok={!!diag?.types?.length} value={diag?.types?.join(", ") || "None"} />
        <Item label="Search radius" value={diag ? `${diag.radiusKm} km` : "…"} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <p className="text-sm text-slate-600">{explain(diag)}</p>
        <button onClick={onRefresh} className="btn-ghost !px-3 !py-1.5" aria-label="Refresh ride requests"><RefreshCw size={14} /></button>
      </div>
    </div>
  );
}

/* ---------- Driver console ---------- */
export default function DriverConsole() {
  const { user, setUser } = useAuth();
  const { online, connected, requests, activeId, setActiveId, error, setError, diag, refresh, goOnline, goOffline, markSent, removeRequest } = useDriver();
  const [offer, setOffer] = useState({});

  // Refresh the profile so an admin approval shows up without a manual page refresh
  useEffect(() => { api("/users/me").then((d) => setUser(d.user)).catch(() => {}); }, []);

  const respond = async (r, action) => {
    try {
      await api(`/rides/${r._id}/respond`, { method: "POST", body: { action, offeredPrice: offer[r._id], message: "" } });
      action === "rejected" ? removeRequest(r._id) : markSent(r._id, action);
    } catch (x) {
      setError(x.message);
    }
  };

  if (!user.livenessVerified) {
    return (
      <div className="rounded-2xl bg-brand-50 p-8 text-center">
        <p className="font-bold">Face liveness check required</p>
        <a className="btn mt-3" href="/dashboard?tab=profile">Go to Profile</a>
      </div>
    );
  }

  if (activeId) return <RideTrack rideId={activeId} onDone={() => setActiveId(null)} />;

  return (
    <div className="space-y-5">
      {user.rideTypeRequest?.status !== "approved" && <TypeRequest />}

      {user.forcedOffline && (
        <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
          You have been set offline by admin{user.offlineReason ? `: ${user.offlineReason}` : "."} Clear your weekly dues to be reactivated.
        </p>
      )}
      <Err msg={error} />

      <button
        onClick={online ? goOffline : goOnline}
        disabled={user.forcedOffline}
        className={`w-full rounded-2xl p-5 text-lg font-extrabold disabled:opacity-50 ${online ? "bg-brand-600 text-white" : "bg-white text-slate-700 shadow-sm"}`}
      >
        {online ? "You are online. Tap to go offline" : "Go online"}
      </button>

      {online && <Status connected={connected} diag={diag} onRefresh={refresh} />}

      {requests.map((r) => (
        <div key={r._id} className="rounded-2xl border-2 border-brand-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              {r.serviceType === "airport" && (
                <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700">
                  <Plane size={12} /> Airport pickup · {r.airport?.name}
                </span>
              )}
              {r.isStudent && <span className="mb-1 mr-1 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700"><GraduationCap size={12} /> Student ride</span>}
              <p className="text-sm font-semibold text-slate-500">{r.pickupDistanceKm} km from you</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-extrabold text-brand-700">₦{(r.desiredPrice || r.calculatedPrice).toLocaleString()}</p>
              {r.isStudent && r.normalPrice && <p className="text-xs text-slate-400"><span className="line-through">₦{r.normalPrice.toLocaleString()}</span> · {r.student?.discountPct}% student discount</p>}
            </div>
          </div>

          <PartyCard person={r.client} role="client" />
          {r.isStudent && r.student && <div className="mt-3"><StudentCard student={r.student} /></div>}

          <p className="mt-3 flex gap-2 text-sm"><MapPin size={16} className="shrink-0 text-brand-600" />{r.pickupAddress}</p>
          <p className="flex gap-2 text-sm"><MapPin size={16} className="shrink-0 text-red-500" />{r.destinationAddress}</p>

          <p className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
            <span>{r.distance} km · ~{r.durationMin} min</span>
            <span className="flex items-center gap-1"><Users size={14} />{r.passengerNum}</span>
            <span>{r.rideOption}</span>
            <span className="flex items-center gap-1"><Wallet size={14} />{r.paymentMethod}</span>
          </p>

          {r.bookingFor?.isForSomeoneElse && (
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-amber-50 p-3 text-sm">
              <ZoomPhoto src={r.bookingFor.picture} alt={r.bookingFor.name} caption={r.bookingFor.name} className="h-14 w-14 shrink-0 rounded-full bg-amber-100 font-bold">{r.bookingFor.name[0]}</ZoomPhoto>
              <p>Booked for <b>{r.bookingFor.name}</b> ({r.bookingFor.relationship}) · {r.bookingFor.phoneNumber} · paid by {r.bookingFor.whoPays}</p>
            </div>
          )}

          {r.sent ? (
            <p className="mt-3 text-sm font-semibold text-brand-700">{r.sent === "accepted" ? "Accepted" : "Offer sent"}. Waiting for the rider's choice…</p>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button className="btn !py-2" onClick={() => respond(r, "accepted")}>Accept</button>
              <button className="btn-ghost !py-2" onClick={() => respond(r, "rejected")}>Reject</button>
              <input type="number" placeholder="Counter price" className="input !w-36 !py-2" value={offer[r._id] || ""} onChange={(e) => setOffer({ ...offer, [r._id]: e.target.value })} />
              <button className="btn-ghost !py-2" disabled={!offer[r._id]} onClick={() => respond(r, "negotiated")}>Negotiate</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}