

// // client/src/components/RideTrack.jsx : one live-ride screen for BOTH roles
// // (driver offers for the client, tracking, chat, call, SOS, report, payment and rating)
// import { useEffect, useRef, useState } from "react";
// import { Loader2, Phone, PhoneOff, Send, Siren } from "lucide-react";
// import { api } from "../api.js";
// import { getSocket } from "../socket.js";
// import { useAuth } from "../App.jsx";
// import RideMap, { decodePolyline } from "./RideMap.jsx";
// import PartyCard from "./PartyCard.jsx";
// import { naira } from "./rideUi.jsx";
// import { Err } from "./ui.jsx";

// const EVENTS = [
//   "ride:driver_response", "ride:assigned", "ride:started", "ride:completed",
//   "ride:cancelled", "ride:offer_declined", "ride:arrived_destination", "ride:payment",
// ];

// export default function RideTrack({ rideId, onDone }) {
//   const { user } = useAuth();
//   const s = getSocket();
//   const isClient = user.role === "client";

//   const [ride, setRide] = useState(null);
//   const [peer, setPeer] = useState(null);
//   const [me, setMe] = useState(null);
//   const [msgs, setMsgs] = useState([]);
//   const [text, setText] = useState("");
//   const [err, setErr] = useState("");
//   const [arrived, setArrived] = useState(false);
//   const [stars, setStars] = useState(5);
//   const [note, setNote] = useState("");
//   const [reporting, setReporting] = useState(false);
//   const [reportText, setReportText] = useState("");

//   // call state
//   const [call, setCall] = useState("idle"); // idle | calling | ringing | connected
//   const offer = useRef(), pc = useRef(), audio = useRef(), lastSent = useRef(0);

//   const load = () => api(`/rides/${rideId}`).then((d) => setRide(d.ride)).catch(() => onDone?.());
//   const act = (path, body) => api(`/rides/${rideId}/${path}`, { method: "POST", body }).then(load).catch((x) => setErr(x.message));

//   /* ------------------------------ audio call ------------------------------- */
//   const signal = (type, data) => s.emit("call:signal", { rideId, type, data });
//   const newPeer = () => {
//     const p = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
//     p.onicecandidate = (e) => e.candidate && signal("ice", e.candidate);
//     p.ontrack = (e) => { audio.current.srcObject = e.streams[0]; };
//     pc.current = p;
//     return p;
//   };
//   const addMic = async (p) => {
//     const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
//     stream.getTracks().forEach((t) => p.addTrack(t, stream));
//   };
//   const hangUp = (notify) => { if (notify) signal("end"); pc.current?.close(); pc.current = null; setCall("idle"); };
//   const startCall = async () => {
//     const p = newPeer(); await addMic(p);
//     await p.setLocalDescription(await p.createOffer());
//     signal("offer", p.localDescription); setCall("calling");
//   };
//   const answerCall = async () => {
//     const p = newPeer(); await p.setRemoteDescription(offer.current); await addMic(p);
//     await p.setLocalDescription(await p.createAnswer());
//     signal("answer", p.localDescription); setCall("connected");
//   };

//   /* -------------------------------- realtime -------------------------------- */
//   useEffect(() => {
//     load();
//     api(`/rides/${rideId}/messages`).then((d) => setMsgs(d.messages)).catch(() => {});

//     const refresh = (e) => e.rideId === rideId && load();
//     const onLoc = (e) => e.rideId === rideId && setPeer({ lat: e.lat, lng: e.lng, eta: e.etaMin });
//     const onChat = (m) => String(m.ride) === rideId && setMsgs((x) => [...x, m]);
//     const onArrived = (e) => e.rideId === rideId && setArrived(true);
//     const onCall = async ({ type, data }) => {
//       if (type === "offer") { offer.current = data; setCall("ringing"); }
//       if (type === "answer") { await pc.current?.setRemoteDescription(data); setCall("connected"); }
//       if (type === "ice") pc.current?.addIceCandidate(data).catch(() => {});
//       if (type === "end" || type === "reject") hangUp(false);
//     };

//     EVENTS.forEach((n) => s.on(n, refresh));
//     s.on("ride:peer_location", onLoc); s.on("chat:message", onChat);
//     s.on("ride:arrived_destination", onArrived); s.on("call:signal", onCall);
//     return () => {
//       EVENTS.forEach((n) => s.off(n, refresh));
//       s.off("ride:peer_location", onLoc); s.off("chat:message", onChat);
//       s.off("ride:arrived_destination", onArrived); s.off("call:signal", onCall);
//       pc.current?.close();
//     };
//   }, [rideId]);

//   // The rider's app streams its own position every ~5 s during the trip (the driver's is sent by DriverContext)
//   useEffect(() => {
//     if (!isClient || !["assigned", "in_progress"].includes(ride?.status)) return;
//     const id = navigator.geolocation.watchPosition((p) => {
//       const here = { lat: p.coords.latitude, lng: p.coords.longitude };
//       setMe(here);
//       if (Date.now() - lastSent.current > 5000) { lastSent.current = Date.now(); s.emit("location:update", { ...here, rideId }); }
//     }, null, { enableHighAccuracy: true });
//     return () => navigator.geolocation.clearWatch(id);
//   }, [ride?.status, isClient]);

//   if (!ride) return <Loader2 className="mx-auto animate-spin text-brand-600" />;

//   const st = ride.status;
//   const other = isClient ? ride.driver : ride.client;
//   const mine = (m) => String(m.from) === String(user._id);
//   const sos = () =>
//     navigator.geolocation.getCurrentPosition(
//       (p) => act("sos", { lat: p.coords.latitude, lng: p.coords.longitude }),
//       () => act("sos", {})
//     );

//   /* ---------- 1. Searching: the rider reviews every driver who responded ---------- */
//   if (["pending", "negotiating"].includes(st)) {
//     const live = ride.driverInteractions.filter((i) => i.driverId && i.action !== "rejected" && i.clientResponse !== "declined");
//     const rejected = ride.driverInteractions.filter((i) => i.driverId && i.action === "rejected");
//     return (
//       <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4">
//         <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
//           <div className="mb-5 text-center">
//             <Loader2 className="mx-auto motion-safe:animate-spin text-brand-600" size={36} />
//             <h2 className="mt-2 text-xl font-extrabold">{live.length ? `${live.length} driver${live.length > 1 ? "s" : ""} responded` : "Looking for an available driver"}</h2>
//             <p className="text-sm text-slate-500">{live.length ? "Review their details, then approve one driver." : "Nearby online drivers can see your request now."}</p>
//           </div>
//           {ride.serviceType === "airport" && <p className="mb-4 rounded-xl bg-sky-50 p-3 text-center text-sm font-semibold text-sky-700">✈ Airport pickup · {ride.airport?.name}</p>}
//           <Err msg={err} />

//           {live.map((i) => (
//             <article key={i._id} className="mb-4 rounded-2xl border border-brand-200 p-4">
//               <div className="mb-3 flex items-center justify-between gap-3">
//                 <p className="text-2xl font-extrabold text-brand-700">{naira(i.action === "negotiated" ? i.offeredPrice : ride.desiredPrice || ride.calculatedPrice)}</p>
//                 <span className={`rounded-full px-3 py-1 text-xs font-bold ${i.action === "negotiated" ? "bg-amber-50 text-amber-700" : "bg-brand-100 text-brand-700"}`}>
//                   {i.action === "negotiated" ? "Counter-offer" : "Accepted your price"}
//                 </span>
//               </div>
//               <PartyCard person={i.driverId} role="driver" />
//               {i.message && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm italic text-slate-600">“{i.message}”</p>}
//               <div className="mt-3 flex gap-2">
//                 <button className="btn flex-1" onClick={() => act("approve", { driverId: i.driverId._id })}>Approve this driver</button>
//                 <button className="btn-ghost" onClick={() => act("decline", { driverId: i.driverId._id })}>Decline</button>
//               </div>
//             </article>
//           ))}

//           {rejected.length > 0 && <p className="text-sm text-slate-500">Declined your ride: {rejected.map((i) => i.driverId.firstName).join(", ")}</p>}
//           <button className="btn-ghost mt-3 w-full" onClick={() => act("cancel", {}).then(() => onDone?.())}>Cancel request</button>
//         </div>
//       </div>
//     );
//   }

//   /* ---------- 2. Cancelled ---------- */
//   if (st === "cancelled") {
//     return (
//       <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
//         <p className="font-bold">Ride cancelled by the {ride.cancelledBy}.</p>
//         <button className="btn mt-4" onClick={onDone}>Done</button>
//       </div>
//     );
//   }

//   /* ---------- 3. Completed: payment and rating ---------- */
//   if (st === "completed") {
//     const rated = isClient ? ride.driverRating : ride.clientRating;
//     return (
//       <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center shadow-sm">
//         <h2 className="text-2xl font-extrabold">Trip complete</h2>
//         <p className="my-2 text-3xl font-extrabold text-brand-700">{naira(ride.finalPrice)}</p>
//         <p className="text-sm text-slate-500">{ride.paymentMethod} · {ride.paymentStatus === "paid" ? "Paid" : "Awaiting payment"}</p>
//         {!isClient && ride.paymentStatus !== "paid" && <button className="btn mt-3" onClick={() => act("confirm-payment")}>I received payment</button>}

//         {!rated ? (
//           <div className="mt-5">
//             <div className="flex justify-center gap-1">
//               {[1, 2, 3, 4, 5].map((n) => (
//                 <button key={n} aria-label={`${n} stars`} onClick={() => setStars(n)} className={`text-3xl ${n <= stars ? "text-amber-400" : "text-slate-300"}`}>★</button>
//               ))}
//             </div>
//             <input className="input mt-3" placeholder="Say something about the trip (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
//             <button className="btn mt-3 w-full" onClick={() => act("rate", { rating: stars, review: note })}>Submit rating</button>
//           </div>
//         ) : (
//           <button className="btn mt-5" onClick={onDone}>Done</button>
//         )}
//         <Err msg={err} />
//       </div>
//     );
//   }

//   /* ---------- 4. Assigned / in progress: live tracking ---------- */
//   return (
//     <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
//       <audio ref={audio} autoPlay />

//       <div className="space-y-3">
//         {arrived && <div className="rounded-xl bg-brand-600 p-3 text-center font-bold text-white">You have arrived at the destination</div>}
//         <RideMap
//           className="h-[420px]"
//           pickup={ride.pickupCoordinates} dest={ride.destinationCoordinates}
//           path={ride.polyline ? decodePolyline(ride.polyline) : null}
//           driver={isClient ? peer : null} me={isClient ? me : peer}
//         />
//         <p className="text-center text-sm font-semibold text-slate-600">
//           {st === "assigned" ? (isClient && peer?.eta != null ? `Driver arrives in about ${peer.eta} min` : "Heading to pickup") : "Ride in progress"}
//         </p>
//       </div>

//       <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
//         <Err msg={err} />
//         <div className="flex items-center justify-between">
//           <p className="text-sm text-slate-500">Agreed fare</p>
//           <p className="text-xl font-extrabold text-brand-700">{naira(ride.finalPrice)}</p>
//         </div>
//         {ride.serviceType === "airport" && <p className="rounded-xl bg-sky-50 p-2.5 text-sm font-semibold text-sky-700">✈ Airport pickup · {ride.airport?.name}</p>}
//         {other && <PartyCard person={other} role={isClient ? "driver" : "client"} compact />}
//         {!isClient && <p className="text-sm text-slate-600"><b>Pickup:</b> {ride.pickupAddress}</p>}

//         <div className="flex flex-wrap gap-2">
//           {call === "idle" && <button className="btn-ghost !py-2" onClick={startCall}><Phone size={16} />Call</button>}
//           {call === "ringing" && (
//             <>
//               <button className="btn !py-2" onClick={answerCall}><Phone size={16} />Answer</button>
//               <button className="btn-ghost !py-2" onClick={() => { signal("reject"); setCall("idle"); }}>Reject</button>
//             </>
//           )}
//           {["calling", "connected"].includes(call) && <button className="btn !bg-red-600 !py-2" onClick={() => hangUp(true)}><PhoneOff size={16} />End call</button>}
//           {!isClient && st === "assigned" && <button className="btn !py-2" onClick={() => act("start")}>Start ride</button>}
//           {!isClient && st === "in_progress" && <button className="btn !py-2" onClick={() => act("end")}>End ride</button>}
//           {st === "assigned" && <button className="btn-ghost !py-2" onClick={() => act("cancel", {})}>Cancel</button>}
//           <button className="btn !bg-red-600 !py-2" onClick={sos}><Siren size={16} />Emergency</button>
//           <button className="btn-ghost !py-2" onClick={() => setReporting(!reporting)}>Report</button>
//         </div>

//         {reporting && (
//           <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); reportText.trim() && act("report", { reason: reportText }).then(() => { setReporting(false); setReportText(""); }); }}>
//             <input className="input" placeholder="What happened?" value={reportText} onChange={(e) => setReportText(e.target.value)} />
//             <button className="btn">Send</button>
//           </form>
//         )}

//         <div className="h-44 space-y-1.5 overflow-auto rounded-xl bg-slate-50 p-3">
//           {msgs.map((m) => (
//             <p key={m._id} className={`max-w-[80%] rounded-xl px-3 py-1.5 text-sm ${mine(m) ? "ml-auto bg-brand-600 text-white" : "bg-white"}`}>{m.text}</p>
//           ))}
//         </div>
//         <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) s.emit("chat:send", { rideId, text }); setText(""); }}>
//           <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" />
//           <button className="btn" aria-label="Send"><Send size={16} /></button>
//         </form>
//       </div>
//     </div>
//   );
// }


// client/src/components/RideTrack.jsx : one live-ride screen for BOTH roles
// (driver offers for the client, tracking, chat, call, SOS, report, payment and rating)
import { useEffect, useRef, useState } from "react";
import { Loader2, Phone, PhoneOff, Send, Siren } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";
import RideMap, { decodePolyline } from "./RideMap.jsx";
import PartyCard from "./PartyCard.jsx";
import StudentCard from "./StudentCard.jsx";
import { naira } from "./rideUi.jsx";
import { Err } from "./ui.jsx";

const EVENTS = [
  "ride:driver_response", "ride:assigned", "ride:started", "ride:completed",
  "ride:cancelled", "ride:offer_declined", "ride:arrived_destination", "ride:payment",
];

export default function RideTrack({ rideId, onDone }) {
  const { user } = useAuth();
  const s = getSocket();
  const isClient = user.role === "client";

  const [ride, setRide] = useState(null);
  const [peer, setPeer] = useState(null);
  const [me, setMe] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [arrived, setArrived] = useState(false);
  const [stars, setStars] = useState(5);
  const [note, setNote] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reportText, setReportText] = useState("");

  // call state
  const [call, setCall] = useState("idle"); // idle | calling | ringing | connected
  const offer = useRef(), pc = useRef(), audio = useRef(), lastSent = useRef(0);

  const load = () => api(`/rides/${rideId}`).then((d) => setRide(d.ride)).catch(() => onDone?.());
  const act = (path, body) => api(`/rides/${rideId}/${path}`, { method: "POST", body }).then(load).catch((x) => setErr(x.message));

  /* ------------------------------ audio call ------------------------------- */
  const signal = (type, data) => s.emit("call:signal", { rideId, type, data });
  const newPeer = () => {
    const p = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    p.onicecandidate = (e) => e.candidate && signal("ice", e.candidate);
    p.ontrack = (e) => { audio.current.srcObject = e.streams[0]; };
    pc.current = p;
    return p;
  };
  const addMic = async (p) => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => p.addTrack(t, stream));
  };
  const hangUp = (notify) => { if (notify) signal("end"); pc.current?.close(); pc.current = null; setCall("idle"); };
  const startCall = async () => {
    const p = newPeer(); await addMic(p);
    await p.setLocalDescription(await p.createOffer());
    signal("offer", p.localDescription); setCall("calling");
  };
  const answerCall = async () => {
    const p = newPeer(); await p.setRemoteDescription(offer.current); await addMic(p);
    await p.setLocalDescription(await p.createAnswer());
    signal("answer", p.localDescription); setCall("connected");
  };

  /* -------------------------------- realtime -------------------------------- */
  useEffect(() => {
    load();
    api(`/rides/${rideId}/messages`).then((d) => setMsgs(d.messages)).catch(() => {});

    const refresh = (e) => e.rideId === rideId && load();
    const onLoc = (e) => e.rideId === rideId && setPeer({ lat: e.lat, lng: e.lng, eta: e.etaMin });
    const onChat = (m) => String(m.ride) === rideId && setMsgs((x) => [...x, m]);
    const onArrived = (e) => e.rideId === rideId && setArrived(true);
    const onCall = async ({ type, data }) => {
      if (type === "offer") { offer.current = data; setCall("ringing"); }
      if (type === "answer") { await pc.current?.setRemoteDescription(data); setCall("connected"); }
      if (type === "ice") pc.current?.addIceCandidate(data).catch(() => {});
      if (type === "end" || type === "reject") hangUp(false);
    };

    EVENTS.forEach((n) => s.on(n, refresh));
    s.on("ride:peer_location", onLoc); s.on("chat:message", onChat);
    s.on("ride:arrived_destination", onArrived); s.on("call:signal", onCall);
    return () => {
      EVENTS.forEach((n) => s.off(n, refresh));
      s.off("ride:peer_location", onLoc); s.off("chat:message", onChat);
      s.off("ride:arrived_destination", onArrived); s.off("call:signal", onCall);
      pc.current?.close();
    };
  }, [rideId]);

  // The rider's app streams its own position every ~5 s during the trip (the driver's is sent by DriverContext)
  useEffect(() => {
    if (!isClient || !["assigned", "in_progress"].includes(ride?.status)) return;
    const id = navigator.geolocation.watchPosition((p) => {
      const here = { lat: p.coords.latitude, lng: p.coords.longitude };
      setMe(here);
      if (Date.now() - lastSent.current > 5000) { lastSent.current = Date.now(); s.emit("location:update", { ...here, rideId }); }
    }, null, { enableHighAccuracy: true });
    return () => navigator.geolocation.clearWatch(id);
  }, [ride?.status, isClient]);

  if (!ride) return <Loader2 className="mx-auto animate-spin text-brand-600" />;

  const st = ride.status;
  const other = isClient ? ride.driver : ride.client;
  const mine = (m) => String(m.from) === String(user._id);
  const sos = () =>
    navigator.geolocation.getCurrentPosition(
      (p) => act("sos", { lat: p.coords.latitude, lng: p.coords.longitude }),
      () => act("sos", {})
    );

  /* ---------- 1. Searching: the rider reviews every driver who responded ---------- */
  if (["pending", "negotiating"].includes(st)) {
    const live = ride.driverInteractions.filter((i) => i.driverId && i.action !== "rejected" && i.clientResponse !== "declined");
    const rejected = ride.driverInteractions.filter((i) => i.driverId && i.action === "rejected");
    return (
      <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4">
        <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
          <div className="mb-5 text-center">
            <Loader2 className="mx-auto motion-safe:animate-spin text-brand-600" size={36} />
            <h2 className="mt-2 text-xl font-extrabold">{live.length ? `${live.length} driver${live.length > 1 ? "s" : ""} responded` : "Looking for an available driver"}</h2>
            <p className="text-sm text-slate-500">{live.length ? "Review their details, then approve one driver." : "Nearby online drivers can see your request now."}</p>
          </div>
          {ride.isStudent && <p className="mb-4 rounded-xl bg-sky-50 p-3 text-center text-sm font-semibold text-sky-700">🎓 Student fare · {ride.student?.discountPct}% off ₦{ride.normalPrice?.toLocaleString()}</p>}
          {ride.serviceType === "airport" && <p className="mb-4 rounded-xl bg-sky-50 p-3 text-center text-sm font-semibold text-sky-700">✈ Airport pickup · {ride.airport?.name}</p>}
          <Err msg={err} />

          {live.map((i) => (
            <article key={i._id} className="mb-4 rounded-2xl border border-brand-200 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-2xl font-extrabold text-brand-700">{naira(i.action === "negotiated" ? i.offeredPrice : ride.desiredPrice || ride.calculatedPrice)}</p>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${i.action === "negotiated" ? "bg-amber-50 text-amber-700" : "bg-brand-100 text-brand-700"}`}>
                  {i.action === "negotiated" ? "Counter-offer" : "Accepted your price"}
                </span>
              </div>
              <PartyCard person={i.driverId} role="driver" />
              {i.message && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm italic text-slate-600">“{i.message}”</p>}
              <div className="mt-3 flex gap-2">
                <button className="btn flex-1" onClick={() => act("approve", { driverId: i.driverId._id })}>Approve this driver</button>
                <button className="btn-ghost" onClick={() => act("decline", { driverId: i.driverId._id })}>Decline</button>
              </div>
            </article>
          ))}

          {rejected.length > 0 && <p className="text-sm text-slate-500">Declined your ride: {rejected.map((i) => i.driverId.firstName).join(", ")}</p>}
          <button className="btn-ghost mt-3 w-full" onClick={() => act("cancel", {}).then(() => onDone?.())}>Cancel request</button>
        </div>
      </div>
    );
  }

  /* ---------- 2. Cancelled ---------- */
  if (st === "cancelled") {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
        <p className="font-bold">Ride cancelled by the {ride.cancelledBy}.</p>
        <button className="btn mt-4" onClick={onDone}>Done</button>
      </div>
    );
  }

  /* ---------- 3. Completed: payment and rating ---------- */
  if (st === "completed") {
    const rated = isClient ? ride.driverRating : ride.clientRating;
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center shadow-sm">
        <h2 className="text-2xl font-extrabold">Trip complete</h2>
        <p className="my-2 text-3xl font-extrabold text-brand-700">{naira(ride.finalPrice)}</p>
        <p className="text-sm text-slate-500">{ride.paymentMethod} · {ride.paymentStatus === "paid" ? "Paid" : "Awaiting payment"}</p>
        {!isClient && ride.paymentStatus !== "paid" && <button className="btn mt-3" onClick={() => act("confirm-payment")}>I received payment</button>}

        {!rated ? (
          <div className="mt-5">
            <div className="flex justify-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} aria-label={`${n} stars`} onClick={() => setStars(n)} className={`text-3xl ${n <= stars ? "text-amber-400" : "text-slate-300"}`}>★</button>
              ))}
            </div>
            <input className="input mt-3" placeholder="Say something about the trip (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn mt-3 w-full" onClick={() => act("rate", { rating: stars, review: note })}>Submit rating</button>
          </div>
        ) : (
          <button className="btn mt-5" onClick={onDone}>Done</button>
        )}
        <Err msg={err} />
      </div>
    );
  }

  /* ---------- 4. Assigned / in progress: live tracking ---------- */
  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <audio ref={audio} autoPlay />

      <div className="space-y-3">
        {arrived && <div className="rounded-xl bg-brand-600 p-3 text-center font-bold text-white">You have arrived at the destination</div>}
        <RideMap
          className="h-[420px]"
          pickup={ride.pickupCoordinates} dest={ride.destinationCoordinates}
          path={ride.polyline ? decodePolyline(ride.polyline) : null}
          driver={isClient ? peer : null} me={isClient ? me : peer}
        />
        <p className="text-center text-sm font-semibold text-slate-600">
          {st === "assigned" ? (isClient && peer?.eta != null ? `Driver arrives in about ${peer.eta} min` : "Heading to pickup") : "Ride in progress"}
        </p>
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <Err msg={err} />
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">Agreed fare</p>
          <p className="text-xl font-extrabold text-brand-700">{naira(ride.finalPrice)}</p>
        </div>
        {ride.serviceType === "airport" && <p className="rounded-xl bg-sky-50 p-2.5 text-sm font-semibold text-sky-700">✈ Airport pickup · {ride.airport?.name}</p>}
        {!isClient && ride.isStudent && ride.student && <StudentCard student={ride.student} compact />}
        {other && <PartyCard person={other} role={isClient ? "driver" : "client"} compact />}
        {!isClient && <p className="text-sm text-slate-600"><b>Pickup:</b> {ride.pickupAddress}</p>}

        <div className="flex flex-wrap gap-2">
          {call === "idle" && <button className="btn-ghost !py-2" onClick={startCall}><Phone size={16} />Call</button>}
          {call === "ringing" && (
            <>
              <button className="btn !py-2" onClick={answerCall}><Phone size={16} />Answer</button>
              <button className="btn-ghost !py-2" onClick={() => { signal("reject"); setCall("idle"); }}>Reject</button>
            </>
          )}
          {["calling", "connected"].includes(call) && <button className="btn !bg-red-600 !py-2" onClick={() => hangUp(true)}><PhoneOff size={16} />End call</button>}
          {!isClient && st === "assigned" && <button className="btn !py-2" onClick={() => act("start")}>Start ride</button>}
          {!isClient && st === "in_progress" && <button className="btn !py-2" onClick={() => act("end")}>End ride</button>}
          {st === "assigned" && <button className="btn-ghost !py-2" onClick={() => act("cancel", {})}>Cancel</button>}
          <button className="btn !bg-red-600 !py-2" onClick={sos}><Siren size={16} />Emergency</button>
          <button className="btn-ghost !py-2" onClick={() => setReporting(!reporting)}>Report</button>
        </div>

        {reporting && (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); reportText.trim() && act("report", { reason: reportText }).then(() => { setReporting(false); setReportText(""); }); }}>
            <input className="input" placeholder="What happened?" value={reportText} onChange={(e) => setReportText(e.target.value)} />
            <button className="btn">Send</button>
          </form>
        )}

        <div className="h-44 space-y-1.5 overflow-auto rounded-xl bg-slate-50 p-3">
          {msgs.map((m) => (
            <p key={m._id} className={`max-w-[80%] rounded-xl px-3 py-1.5 text-sm ${mine(m) ? "ml-auto bg-brand-600 text-white" : "bg-white"}`}>{m.text}</p>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) s.emit("chat:send", { rideId, text }); setText(""); }}>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" />
          <button className="btn" aria-label="Send"><Send size={16} /></button>
        </form>
      </div>
    </div>
  );
}