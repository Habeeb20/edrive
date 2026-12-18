// client/src/pages/ScheduleBrowse.jsx : "Find a scheduled ride": everyone can see every open ride
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarClock, Clock, Plus, Route } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import PlaceInput from "../components/PlaceInput.jsx";
import ScheduleForm from "../components/ScheduleForm.jsx";
import ScheduleDetail from "../components/ScheduleDetail.jsx";
import { SeatMeter, fmtWhen, naira, shortPlace } from "../components/scheduleUi.jsx";

function Card({ s, onOpen }) {
  const full = s.status === "occupied";
  return (
    <button onClick={onOpen} className={`rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:shadow-md ${full ? "border-slate-100 opacity-75" : "border-slate-100 hover:border-brand-200"}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm font-extrabold text-brand-700"><Clock size={15} />{fmtWhen(s.departAt)}</p>
        <p className="text-xl font-extrabold text-slate-900">{naira(s.pricePerSeat)}<span className="text-xs font-semibold text-slate-400"> / seat</span></p>
      </div>
      <p className="flex items-center gap-2 text-sm"><span className="h-2 w-2 shrink-0 rounded-full bg-brand-600" /><span className="truncate">{shortPlace(s.origin.address)}</span></p>
      <p className="mt-1 flex items-center gap-2 text-sm font-bold"><span className="h-2 w-2 shrink-0 rounded-full bg-red-500" /><span className="truncate">{shortPlace(s.destination.address)}</span></p>
      <div className="my-3"><SeatMeter total={s.seatsTotal} left={s.seatsLeft} /></div>
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 font-bold text-brand-700">{s.owner.profilePicture ? <img src={s.owner.profilePicture} alt="" className="h-full w-full object-cover" /> : s.owner.firstName[0]}</span>
          <span className="truncate">{s.owner.firstName} · ★ {s.owner.ratings ? Number(s.owner.ratings).toFixed(1) : "New"}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1"><Route size={12} />{s.distanceKm} km</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {full && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">Occupied</span>}
        {s.isMine && <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700">Your ride</span>}
        {s.myInterest === "pending" && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">Interest sent</span>}
        {s.myInterest === "accepted" && <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-bold text-brand-700">You have a seat</span>}
      </div>
    </button>
  );
}

export default function ScheduleBrowse() {
  const [params, setParams] = useSearchParams();
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [f, setF] = useState({ date: "", maxPrice: "", seats: "", includeFull: false });
  const [data, setData] = useState({ schedules: [], page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [posting, setPosting] = useState(false);
  const [open, setOpen] = useState(null);
  const timer = useRef();

  const query = (page) => {
    const qs = new URLSearchParams({ page });
    if (from?.lat) { qs.set("fromLat", from.lat); qs.set("fromLng", from.lng); }
    if (to?.lat) { qs.set("toLat", to.lat); qs.set("toLng", to.lng); }
    if (f.date) qs.set("date", f.date);
    if (f.maxPrice) qs.set("maxPrice", f.maxPrice);
    if (f.seats) qs.set("seats", f.seats);
    if (f.includeFull) qs.set("includeFull", "1");
    return qs;
  };
  const load = async (page = 1) => {
    setLoading(true); setErr("");
    try {
      const d = await api(`/schedules?${query(page)}`);
      setData((cur) => ({ ...d, schedules: page > 1 ? [...cur.schedules, ...d.schedules] : d.schedules }));
    } catch (x) { setErr(x.message); }
    setLoading(false);
  };
  useEffect(() => { const t = setTimeout(() => load(1), 300); return () => clearTimeout(t); }, [from?.lat, to?.lat, JSON.stringify(f)]);

  // Real time: a new ride, or a ride filling up, updates this list for everyone
  useEffect(() => {
    const s = getSocket(), bump = () => { clearTimeout(timer.current); timer.current = setTimeout(() => load(1), 800); };
    s.on("schedule:new", bump); s.on("schedule:changed", bump);
    return () => { s.off("schedule:new", bump); s.off("schedule:changed", bump); clearTimeout(timer.current); };
  }, [from?.lat, to?.lat, JSON.stringify(f)]);

  useEffect(() => { const id = params.get("open"); if (id) setOpen(id); }, [params]);
  const close = () => { setOpen(null); if (params.get("open")) { params.delete("open"); setParams(params, { replace: true }); } };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-brand-900 p-6 text-white">
        <div><h2 className="flex items-center gap-2 text-2xl font-extrabold"><CalendarClock />Scheduled rides</h2><p className="text-brand-100">Going somewhere soon? Post it. Heading the same way? Grab a seat.</p></div>
        <button className="btn !bg-white !text-brand-700 hover:!bg-brand-50" onClick={() => setPosting(true)}><Plus size={16} />Post a ride</button>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="grid gap-x-4 md:grid-cols-2">
          <PlaceInput label="Leaving from (optional)" value={from} onChange={setFrom} />
          <PlaceInput label="Going to (optional)" value={to} onChange={setTo} />
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-sm font-semibold">Date<input type="date" className="input mt-1" value={f.date} onChange={set("date")} /></label>
          <label className="text-sm font-semibold">Max price (₦)<input type="number" min="0" className="input mt-1 !w-32" value={f.maxPrice} onChange={set("maxPrice")} /></label>
          <label className="text-sm font-semibold">Seats needed<select className="input mt-1 !w-28" value={f.seats} onChange={set("seats")}><option value="">Any</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}</select></label>
          <label className="flex items-center gap-2 pb-3 text-sm font-semibold"><input type="checkbox" checked={f.includeFull} onChange={set("includeFull")} />Show occupied rides</label>
          <span className="ml-auto pb-3 text-sm text-slate-500">{data.total} ride{data.total === 1 ? "" : "s"}</span>
        </div>
      </div>

      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {!loading && !data.schedules.length && (
        <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
          <CalendarClock size={40} className="mb-3 text-brand-600" /><p className="font-bold">No scheduled rides match</p><p className="text-sm text-slate-500">Try another date or area, or post your own ride.</p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{data.schedules.map((s) => <Card key={s._id} s={s} onOpen={() => setOpen(s._id)} />)}</div>
      {loading && <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />}
      {!loading && data.page < data.pages && <button className="btn-ghost mx-auto" onClick={() => load(data.page + 1)}>Load more</button>}

      {posting && <ScheduleForm onClose={() => setPosting(false)} onPosted={(s) => { setPosting(false); load(1); setOpen(s._id); }} />}
      {open && <ScheduleDetail scheduleId={open} onClose={close} onChanged={() => load(1)} />}
    </div>
  );
}