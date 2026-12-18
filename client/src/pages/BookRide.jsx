

// // client/src/pages/BookRide.jsx : one booking screen for normal rides (mode="ride") and airport pickups (mode="airport")
// import { useEffect, useMemo, useRef, useState } from "react";
// import { Plane } from "lucide-react";
// import { api } from "../api.js";
// import { useAuth } from "../App.jsx";
// import { Field, Err } from "../components/ui.jsx";
// import RideMap, { decodePolyline } from "../components/RideMap.jsx";
// import RideTrack from "../components/RideTrack.jsx";

// /* Address box: waits 400 ms, needs 3+ characters, one session token per search = the fewest billable Google calls */
// function PlaceInput({ value, onChange, bias, label }) {
//   const [text, setText] = useState("");
//   const [list, setList] = useState([]);
//   const session = useRef(crypto.randomUUID());
//   const timer = useRef();

//   useEffect(() => { setText(value?.address || ""); }, [value?.address]);

//   const type = (e) => {
//     const v = e.target.value;
//     setText(v);
//     onChange({ address: v });
//     clearTimeout(timer.current);
//     if (v.trim().length < 3) return setList([]);
//     timer.current = setTimeout(async () => {
//       const q = `/geo/autocomplete?q=${encodeURIComponent(v)}&session=${session.current}${bias?.lat ? `&lat=${bias.lat}&lng=${bias.lng}` : ""}`;
//       try { setList((await api(q)).suggestions); } catch { setList([]); }
//     }, 400);
//   };
//   const pick = async (s) => {
//     setList([]);
//     const place = await api(`/geo/place/${s.placeId}?session=${session.current}`);
//     session.current = crypto.randomUUID();
//     onChange(place);
//   };

//   return (
//     <div className="relative">
//       <Field label={label}><input className="input" value={text} onChange={type} autoComplete="off" /></Field>
//       {list.length > 0 && (
//         <ul className="absolute z-20 -mt-3 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
//           {list.map((s) => (
//             <li key={s.placeId}><button type="button" onClick={() => pick(s)} className="block w-full px-4 py-2.5 text-left text-sm hover:bg-brand-50">{s.text}</button></li>
//           ))}
//         </ul>
//       )}
//     </div>
//   );
// }

// /* Airport box: search by state or airport name. The list is local data (no Google call); only the chosen airport's coordinates are fetched (cached). */
// function AirportPicker({ value, onChange, onError }) {
//   const [all, setAll] = useState([]);
//   const [text, setText] = useState("");
//   const [open, setOpen] = useState(false);

//   useEffect(() => { api("/geo/airports").then((d) => setAll(d.airports)).catch((x) => onError(x.message)); }, []);
//   useEffect(() => { if (value?.address) setText(value.address); }, [value?.address]);

//   const matches = useMemo(() => {
//     const q = text.trim().toLowerCase();
//     return all.filter((a) => !q || `${a.stateLabel} ${a.name}`.toLowerCase().includes(q)).slice(0, 8);
//   }, [all, text]);

//   const pick = async (a) => {
//     setOpen(false);
//     setText(`${a.name}, ${a.stateLabel}`);
//     onError("");
//     try {
//       const loc = await api(`/geo/airport?state=${a.state}&name=${encodeURIComponent(a.name)}`);
//       onChange({ address: loc.address, lat: loc.lat, lng: loc.lng, airport: a });
//     } catch (x) {
//       onChange(null);
//       onError(x.message);
//     }
//   };

//   return (
//     <div className="relative">
//       <Field label="Airport pickup (search by state or airport)">
//         <input
//           className="input" value={text} autoComplete="off" placeholder="e.g. Lagos, Abuja, Port Harcourt…"
//           onChange={(e) => { setText(e.target.value); setOpen(true); onChange(null); }}
//           onFocus={() => setOpen(true)}
//           onBlur={() => setTimeout(() => setOpen(false), 150)}
//         />
//       </Field>
//       {open && matches.length > 0 && (
//         <ul role="listbox" className="absolute z-20 -mt-3 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
//           {matches.map((a) => (
//             <li key={`${a.state}-${a.name}`}>
//               <button type="button" role="option" onMouseDown={() => pick(a)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-brand-50">
//                 <Plane size={16} className="mt-0.5 shrink-0 text-brand-600" />
//                 <span className="text-sm"><b className="block">{a.name}</b><span className="text-slate-500">{a.stateLabel}</span></span>
//               </button>
//             </li>
//           ))}
//         </ul>
//       )}
//     </div>
//   );
// }

// export default function BookRide({ mode = "ride" }) {
//   const { user } = useAuth();
//   const airportMode = mode === "airport";

//   const [pickup, setPickup] = useState(null);
//   const [dest, setDest] = useState(null);
//   const [quote, setQuote] = useState(null);
//   const [f, setF] = useState({ desiredPrice: "", passengerNum: 1, rideOption: "economy", paymentMethod: "cash", forSomeoneElse: false, bookingName: "", bookingPhone: "", bookingRelationship: "", whoPays: "me" });
//   const [pic, setPic] = useState(null);
//   const [rideId, setRideId] = useState(null);
//   const [err, setErr] = useState("");
//   const [busy, setBusy] = useState(false);
//   const on = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

//   useEffect(() => {
//     api("/rides/active").then((d) => d.ride && setRideId(d.ride._id)).catch(() => {});
//     if (airportMode) return;
//     // Free browser GPS, then ONE cached Nominatim lookup to prefill the address
//     navigator.geolocation?.getCurrentPosition(async ({ coords }) => {
//       try { setPickup(await api(`/geo/reverse?lat=${coords.latitude}&lng=${coords.longitude}`)); }
//       catch { setPickup({ address: "", lat: coords.latitude, lng: coords.longitude }); }
//     });
//   }, []);

//   // Quote only when BOTH places were chosen from suggestions
//   useEffect(() => {
//     setQuote(null);
//     if (pickup?.lat && dest?.lat) {
//       setErr("");
//       api("/geo/quote", { method: "POST", body: { pickup: { lat: pickup.lat, lng: pickup.lng }, destination: { lat: dest.lat, lng: dest.lng } } }).then(setQuote).catch((x) => setErr(x.message));
//     }
//   }, [pickup?.lat, pickup?.lng, dest?.lat, dest?.lng]);

//   if (!user.livenessVerified) {
//     return (
//       <div className="rounded-2xl bg-brand-50 p-8 text-center">
//         <p className="font-bold">Quick face check first</p>
//         <p className="mb-4 text-sm text-slate-500">Riders must complete the face liveness check before booking.</p>
//         <a className="btn" href="/dashboard?tab=profile">Go to Profile</a>
//       </div>
//     );
//   }
//   if (rideId) return <RideTrack rideId={rideId} onDone={() => setRideId(null)} />;

//   const submit = async (e) => {
//     e.preventDefault();
//     setBusy(true); setErr("");
//     const fd = new FormData();
//     Object.entries({ ...f, pickupAddress: pickup.address, pickupLat: pickup.lat, pickupLng: pickup.lng, destinationAddress: dest.address, destLat: dest.lat, destLng: dest.lng })
//       .forEach(([k, v]) => v !== "" && fd.append(k, v));
//     if (airportMode) { fd.append("serviceType", "airport"); fd.append("airportState", pickup.airport.state); fd.append("airportName", pickup.airport.name); }
//     if (pic) fd.append("picture", pic);
//     try {
//       const d = await api("/rides", { method: "POST", form: fd });
//       setRideId(d.ride._id);
//       window.dispatchEvent(new Event("edrive:ride"));
//     } catch (x) { setErr(x.message); }
//     setBusy(false);
//   };

//   const path = quote?.polyline ? decodePolyline(quote.polyline) : null;

//   return (
//     <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
//       <form onSubmit={submit} className="rounded-2xl bg-white p-6 shadow-sm">
//         {airportMode && (
//           <div className="mb-4 flex items-center gap-3 rounded-xl bg-sky-50 p-3 text-sm font-semibold text-sky-700">
//             <Plane size={18} /> Airport pickup: a driver meets you at the airport and takes you to your destination.
//           </div>
//         )}
//         <Err msg={err} />

//         {airportMode ? <AirportPicker value={pickup} onChange={setPickup} onError={setErr} /> : <PlaceInput label="Pickup" value={pickup} onChange={setPickup} bias={pickup} />}
//         <PlaceInput label="Destination" value={dest} onChange={setDest} bias={pickup} />

//         {quote && (
//           <div className="mb-4 rounded-xl bg-brand-50 p-4">
//             <p className="text-sm text-slate-500">Calculated fare ({quote.distanceKm} km at ₦{quote.ratePerKm}/km)</p>
//             <p className="text-3xl font-extrabold text-brand-700">₦{quote.fare.toLocaleString()}</p>
//           </div>
//         )}

//         <Field label={quote ? `Your preferred price (₦${quote.min} to ₦${quote.max})` : "Your preferred price"}>
//           <input type="number" className="input" min={quote?.min} max={quote?.max} value={f.desiredPrice} onChange={on("desiredPrice")} placeholder="Optional" />
//         </Field>

//         <div className="grid grid-cols-3 gap-3">
//           <Field label="Passengers"><input type="number" min="1" max="8" className="input" value={f.passengerNum} onChange={on("passengerNum")} /></Field>
//           <Field label="Ride type"><select className="input" value={f.rideOption} onChange={on("rideOption")}><option>economy</option><option>premium</option><option>shared</option></select></Field>
//           <Field label="Payment"><select className="input" value={f.paymentMethod} onChange={on("paymentMethod")}><option>cash</option><option>transfer</option></select></Field>
//         </div>

// {/* <option>voucher</option> */}
//         <label className="mb-4 flex items-center gap-2 text-sm font-semibold">
//           <input type="checkbox" checked={f.forSomeoneElse} onChange={on("forSomeoneElse")} />Book for someone else
//         </label>
//         {f.forSomeoneElse && (
//           <div className="rounded-xl border border-brand-200 p-4">
//             <div className="grid grid-cols-2 gap-3">
//               <Field label="Their name"><input required className="input" onChange={on("bookingName")} /></Field>
//               <Field label="Their phone"><input required className="input" onChange={on("bookingPhone")} /></Field>
//               <Field label="Relationship"><input required className="input" onChange={on("bookingRelationship")} /></Field>
//               <Field label="Who pays"><select className="input" value={f.whoPays} onChange={on("whoPays")}><option value="me">I pay</option><option value="them">They pay</option></select></Field>
//             </div>
//             <Field label="Their picture (optional)"><input type="file" accept="image/*" className="input" onChange={(e) => setPic(e.target.files[0])} /></Field>
//           </div>
//         )}

//         <button className="btn mt-4 w-full" disabled={busy || !quote}>{busy ? "Sending…" : "Find a driver"}</button>
//       </form>

//       <div className="space-y-3">
//         <RideMap className="h-[420px]" pickup={pickup} dest={dest} path={path} />
//         {quote && <p className="text-center text-sm font-semibold text-slate-600">{quote.distanceKm} km · about {quote.durationMin} min drive</p>}
//       </div>
//     </div>
//   );
// }







// client/src/pages/BookRide.jsx : one booking screen for normal rides (mode="ride") and airport pickups (mode="airport")
import { useEffect, useMemo, useRef, useState } from "react";
import { GraduationCap, Plane } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import { Field, Err } from "../components/ui.jsx";
import RideMap, { decodePolyline } from "../components/RideMap.jsx";
import RideTrack from "../components/RideTrack.jsx";
import StudentGate, { StudentBar } from "../components/StudentGate.jsx";

/* Address box: waits 400 ms, needs 3+ characters, one session token per search = the fewest billable Google calls */
function PlaceInput({ value, onChange, bias, label }) {
  const [text, setText] = useState("");
  const [list, setList] = useState([]);
  const session = useRef(crypto.randomUUID());
  const timer = useRef();

  useEffect(() => { setText(value?.address || ""); }, [value?.address]);

  const type = (e) => {
    const v = e.target.value;
    setText(v);
    onChange({ address: v });
    clearTimeout(timer.current);
    if (v.trim().length < 3) return setList([]);
    timer.current = setTimeout(async () => {
      const q = `/geo/autocomplete?q=${encodeURIComponent(v)}&session=${session.current}${bias?.lat ? `&lat=${bias.lat}&lng=${bias.lng}` : ""}`;
      try { setList((await api(q)).suggestions); } catch { setList([]); }
    }, 400);
  };
  const pick = async (s) => {
    setList([]);
    const place = await api(`/geo/place/${s.placeId}?session=${session.current}`);
    session.current = crypto.randomUUID();
    onChange(place);
  };

  return (
    <div className="relative">
      <Field label={label}><input className="input" value={text} onChange={type} autoComplete="off" /></Field>
      {list.length > 0 && (
        <ul className="absolute z-20 -mt-3 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {list.map((s) => (
            <li key={s.placeId}><button type="button" onClick={() => pick(s)} className="block w-full px-4 py-2.5 text-left text-sm hover:bg-brand-50">{s.text}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Airport box: search by state or airport name. The list is local data (no Google call); only the chosen airport's coordinates are fetched (cached). */
function AirportPicker({ value, onChange, onError }) {
  const [all, setAll] = useState([]);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => { api("/geo/airports").then((d) => setAll(d.airports)).catch((x) => onError(x.message)); }, []);
  useEffect(() => { if (value?.address) setText(value.address); }, [value?.address]);

  const matches = useMemo(() => {
    const q = text.trim().toLowerCase();
    return all.filter((a) => !q || `${a.stateLabel} ${a.name}`.toLowerCase().includes(q)).slice(0, 8);
  }, [all, text]);

  const pick = async (a) => {
    setOpen(false);
    setText(`${a.name}, ${a.stateLabel}`);
    onError("");
    try {
      const loc = await api(`/geo/airport?state=${a.state}&name=${encodeURIComponent(a.name)}`);
      onChange({ address: loc.address, lat: loc.lat, lng: loc.lng, airport: a });
    } catch (x) {
      onChange(null);
      onError(x.message);
    }
  };

  return (
    <div className="relative">
      <Field label="Airport pickup (search by state or airport)">
        <input
          className="input" value={text} autoComplete="off" placeholder="e.g. Lagos, Abuja, Port Harcourt…"
          onChange={(e) => { setText(e.target.value); setOpen(true); onChange(null); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
      </Field>
      {open && matches.length > 0 && (
        <ul role="listbox" className="absolute z-20 -mt-3 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {matches.map((a) => (
            <li key={`${a.state}-${a.name}`}>
              <button type="button" role="option" onMouseDown={() => pick(a)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-brand-50">
                <Plane size={16} className="mt-0.5 shrink-0 text-brand-600" />
                <span className="text-sm"><b className="block">{a.name}</b><span className="text-slate-500">{a.stateLabel}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function BookRide({ mode = "ride" }) {
  const { user } = useAuth();
  const airportMode = mode === "airport";
  const studentMode = mode === "student";
  const [studentInfo, setStudentInfo] = useState(null); // set once the student card is verified

  const [pickup, setPickup] = useState(null);
  const [dest, setDest] = useState(null);
  const [quote, setQuote] = useState(null);
  const [f, setF] = useState({ desiredPrice: "", passengerNum: 1, rideOption: "economy", paymentMethod: "cash", forSomeoneElse: false, bookingName: "", bookingPhone: "", bookingRelationship: "", whoPays: "me" });
  const [pic, setPic] = useState(null);
  const [rideId, setRideId] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const on = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  useEffect(() => {
    api("/rides/active").then((d) => d.ride && setRideId(d.ride._id)).catch(() => {});
    if (airportMode) return;
    // Free browser GPS, then ONE cached Nominatim lookup to prefill the address
    navigator.geolocation?.getCurrentPosition(async ({ coords }) => {
      try { setPickup(await api(`/geo/reverse?lat=${coords.latitude}&lng=${coords.longitude}`)); }
      catch { setPickup({ address: "", lat: coords.latitude, lng: coords.longitude }); }
    });
  }, []);

  // Quote only when BOTH places were chosen from suggestions
  useEffect(() => {
    setQuote(null);
    if (pickup?.lat && dest?.lat && (!studentMode || studentInfo?.valid)) {
      setErr("");
      api(studentMode ? "/student/quote" : "/geo/quote", { method: "POST", body: { pickup: { lat: pickup.lat, lng: pickup.lng }, destination: { lat: dest.lat, lng: dest.lng } } }).then(setQuote).catch((x) => setErr(x.message));
    }
  }, [pickup?.lat, pickup?.lng, dest?.lat, dest?.lng, studentInfo?.valid]);

  if (!user.livenessVerified) {
    return (
      <div className="rounded-2xl bg-brand-50 p-8 text-center">
        <p className="font-bold">Quick face check first</p>
        <p className="mb-4 text-sm text-slate-500">Riders must complete the face liveness check before booking.</p>
        <a className="btn" href="/dashboard?tab=profile">Go to Profile</a>
      </div>
    );
  }
  if (rideId) return <RideTrack rideId={rideId} onDone={() => setRideId(null)} />;
  if (studentMode && !studentInfo?.valid) return <StudentGate onVerified={setStudentInfo} />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const fd = new FormData();
    Object.entries({ ...f, pickupAddress: pickup.address, pickupLat: pickup.lat, pickupLng: pickup.lng, destinationAddress: dest.address, destLat: dest.lat, destLng: dest.lng })
      .forEach(([k, v]) => v !== "" && fd.append(k, v));
    if (studentMode) fd.append("student", "true");
    if (airportMode) { fd.append("serviceType", "airport"); fd.append("airportState", pickup.airport.state); fd.append("airportName", pickup.airport.name); }
    if (pic) fd.append("picture", pic);
    try {
      const d = await api("/rides", { method: "POST", form: fd });
      setRideId(d.ride._id);
      window.dispatchEvent(new Event("edrive:ride"));
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  const path = quote?.polyline ? decodePolyline(quote.polyline) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <form onSubmit={submit} className="rounded-2xl bg-white p-6 shadow-sm">
        {airportMode && (
          <div className="mb-4 flex items-center gap-3 rounded-xl bg-sky-50 p-3 text-sm font-semibold text-sky-700">
            <Plane size={18} /> Airport pickup: a driver meets you at the airport and takes you to your destination.
          </div>
        )}
        <Err msg={err} />

        {studentMode && studentInfo && <StudentBar info={studentInfo} onUnlink={() => setStudentInfo(null)} />}
        {airportMode ? <AirportPicker value={pickup} onChange={setPickup} onError={setErr} /> : <PlaceInput label="Pickup" value={pickup} onChange={setPickup} bias={pickup} />}
        <PlaceInput label="Destination" value={dest} onChange={setDest} bias={pickup} />

        {quote && (
          <div className="mb-4 rounded-xl bg-brand-50 p-4">
            <p className="text-sm text-slate-500">{quote.isStudent ? "Student fare" : "Calculated fare"} ({quote.distanceKm} km at ₦{quote.ratePerKm}/km)</p>
            {quote.isStudent ? (
              <>
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-lg font-semibold text-slate-400 line-through" aria-label="Normal fare">₦{quote.normalFare.toLocaleString()}</span>
                  <span className="text-3xl font-extrabold text-brand-700">₦{quote.fare.toLocaleString()}</span>
                  <span className="rounded-full bg-brand-600 px-2.5 py-1 text-xs font-extrabold text-white">{quote.discountPct}% student discount</span>
                </div>
                <p className="mt-1 text-sm font-semibold text-brand-700">You save ₦{quote.discountAmount.toLocaleString()}</p>
              </>
            ) : <p className="text-3xl font-extrabold text-brand-700">₦{quote.fare.toLocaleString()}</p>}
          </div>
        )}

        <Field label={quote ? `Your preferred price (₦${quote.min} to ₦${quote.max})` : "Your preferred price"}>
          <input type="number" className="input" min={quote?.min} max={quote?.max} value={f.desiredPrice} onChange={on("desiredPrice")} placeholder="Optional" />
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Passengers"><input type="number" min="1" max="8" className="input" value={f.passengerNum} onChange={on("passengerNum")} /></Field>
          <Field label="Ride type"><select className="input" value={f.rideOption} onChange={on("rideOption")}><option>economy</option><option>premium</option><option>shared</option></select></Field>
          <Field label="Payment"><select className="input" value={f.paymentMethod} onChange={on("paymentMethod")}><option>cash</option><option>transfer</option><option>voucher</option></select></Field>
        </div>

        <label className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={f.forSomeoneElse} onChange={on("forSomeoneElse")} />Book for someone else
        </label>
        {f.forSomeoneElse && (
          <div className="rounded-xl border border-brand-200 p-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Their name"><input required className="input" onChange={on("bookingName")} /></Field>
              <Field label="Their phone"><input required className="input" onChange={on("bookingPhone")} /></Field>
              <Field label="Relationship"><input required className="input" onChange={on("bookingRelationship")} /></Field>
              <Field label="Who pays"><select className="input" value={f.whoPays} onChange={on("whoPays")}><option value="me">I pay</option><option value="them">They pay</option></select></Field>
            </div>
            <Field label="Their picture (optional)"><input type="file" accept="image/*" className="input" onChange={(e) => setPic(e.target.files[0])} /></Field>
          </div>
        )}

        <button className="btn mt-4 w-full" disabled={busy || !quote}>{busy ? "Sending…" : "Find a driver"}</button>
      </form>

      <div className="space-y-3">
        <RideMap className="h-[420px]" pickup={pickup} dest={dest} path={path} />
        {quote && <p className="text-center text-sm font-semibold text-slate-600">{quote.distanceKm} km · about {quote.durationMin} min drive</p>}
      </div>
    </div>
  );
}