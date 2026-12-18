// client/src/components/ScheduleForm.jsx : post a scheduled ride ("I am going to Ikeja at 5pm, 2 seats, ₦1,000 each")
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import { Err, Field } from "./ui.jsx";
import PlaceInput from "./PlaceInput.jsx";
import RideMap, { decodePolyline } from "./RideMap.jsx";
import { fmtTime, inputValue, naira } from "./scheduleUi.jsx";

const defaultWhen = () => {
  const d = new Date();
  d.setHours(17, 0, 0, 0);
  if (d.getTime() < Date.now() + 30 * 60000) d.setTime(Date.now() + 60 * 60000);
  return inputValue(d);
};

export default function ScheduleForm({ onClose, onPosted }) {
  const { user } = useAuth();
  const car = [user.carDetails?.make, user.carDetails?.model, user.carDetails?.color].filter(Boolean).join(" ");
  const [origin, setOrigin] = useState(null);
  const [dest, setDest] = useState(null);
  const [quote, setQuote] = useState(null);
  const [f, setF] = useState({ when: defaultWhen(), seats: 2, price: "", vehicle: car, note: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { // start from where you are now (free browser GPS + one cached lookup)
    navigator.geolocation?.getCurrentPosition(async ({ coords }) => {
      try { setOrigin(await api(`/geo/reverse?lat=${coords.latitude}&lng=${coords.longitude}`)); } catch { /* the user can type it */ }
    });
  }, []);
  useEffect(() => { // route, distance and minutes once both places are chosen
    setQuote(null);
    if (origin?.lat && dest?.lat) api("/geo/quote", { method: "POST", body: { pickup: origin, destination: dest } }).then(setQuote).catch((x) => setErr(x.message));
  }, [origin?.lat, origin?.lng, dest?.lat, dest?.lng]);

  const departAt = new Date(f.when);
  const total = Number(f.seats) * Number(f.price || 0);
  const ready = origin?.lat && dest?.lat && f.price !== "" && !Number.isNaN(departAt.getTime());

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const d = await api("/schedules", { method: "POST", body: {
        origin: { address: origin.address, lat: origin.lat, lng: origin.lng },
        destination: { address: dest.address, lat: dest.lat, lng: dest.lng },
        departAt: departAt.toISOString(), seats: Number(f.seats), pricePerSeat: Number(f.price), vehicle: f.vehicle, note: f.note,
      } });
      onPosted(d.schedule);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Post a scheduled ride">
      <form onSubmit={submit} className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <div><h2 className="text-xl font-extrabold">Post a scheduled ride</h2><p className="text-sm text-slate-500">Tell people where you are going and when. They send interest, you choose who rides with you.</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <Err msg={err} />

        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <PlaceInput label="Leaving from" value={origin} onChange={setOrigin} bias={origin} />
            <PlaceInput label="Going to" value={dest} onChange={setDest} bias={origin} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Leaving on"><input required type="datetime-local" className="input" min={inputValue(Date.now() + 15 * 60000)} value={f.when} onChange={set("when")} /></Field>
              <Field label="Passengers you will take"><select className="input" value={f.seats} onChange={set("seats")}>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n}</option>)}</select></Field>
              <Field label="Price per passenger (₦)"><input required type="number" min="0" className="input" value={f.price} onChange={set("price")} placeholder="1000" /></Field>
              <Field label="Vehicle (optional)"><input className="input" maxLength={80} value={f.vehicle} onChange={set("vehicle")} placeholder="e.g. Toyota Camry, black" /></Field>
            </div>
            <Field label="Note for passengers (optional)"><textarea className="input" rows={2} maxLength={300} value={f.note} onChange={set("note")} placeholder="Pickup landmark, luggage space, music…" /></Field>
          </div>

          <div className="space-y-3">
            <RideMap className="h-56" pickup={origin} dest={dest} path={quote?.polyline ? decodePolyline(quote.polyline) : null} />
            {quote && <p className="text-center text-sm font-semibold text-slate-600">{quote.distanceKm} km · about {quote.durationMin} min{!Number.isNaN(departAt.getTime()) && ` · arrive around ${fmtTime(departAt.getTime() + quote.durationMin * 60000)}`}</p>}
            <div className="rounded-2xl bg-brand-50 p-4 text-sm">
              <p className="font-bold text-slate-800">{f.seats} passenger{f.seats > 1 ? "s" : ""} × {naira(f.price)} = <span className="text-brand-700">{naira(total)}</span> when full</p>
              <p className="mt-1 text-xs text-slate-500">You decide who joins. You can never accept more than {f.seats}. When every seat is taken the ride shows as <b>Occupied</b> and nobody else can send interest.</p>
            </div>
            <button className="btn w-full" disabled={busy || !ready}>{busy ? "Posting…" : "Post my ride"}</button>
          </div>
        </div>
      </form>
    </div>
  );
}