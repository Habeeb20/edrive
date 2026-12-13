// client/src/pages/TruckBrowse.jsx : search and rent trucks (client)
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapPin, Search, Star, Truck, Users, Weight } from "lucide-react";
import { api } from "../api.js";
import TruckDetail from "../components/TruckDetail.jsx";
import { CATEGORIES, categoryLabel, naira, todayISO } from "../components/rentalUi.jsx";

const SORTS = [["new", "Newest"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["rating", "Top rated"]];

function TruckCard({ truck, onOpen }) {
  return (
    <button onClick={onOpen} className="group overflow-hidden rounded-2xl border border-slate-100 bg-white text-left shadow-sm transition hover:border-brand-200 hover:shadow-md">
      <div className="relative h-44 bg-slate-100">
        <img src={truck.photos[0]} alt="" className="h-full w-full object-cover transition group-hover:scale-105" loading="lazy" />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-slate-700">{categoryLabel(truck.category)}</span>
        {truck.instantBook && <span className="absolute right-3 top-3 rounded-full bg-brand-600 px-2.5 py-1 text-xs font-bold text-white">Instant book</span>}
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="font-extrabold text-slate-900">{truck.title}</p>
          <p className="shrink-0 text-lg font-extrabold text-brand-700">{naira(truck.pricePerDay)}<span className="text-xs font-semibold text-slate-400">/day</span></p>
        </div>
        <p className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} />{[truck.location?.city, truck.location?.state].filter(Boolean).join(", ")}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          {truck.capacityTonnes > 0 && <span className="flex items-center gap-1"><Weight size={13} />{truck.capacityTonnes} t</span>}
          {truck.driverAvailable && <span className="flex items-center gap-1"><Users size={13} />Driver available</span>}
          <span className="flex items-center gap-1"><Star size={13} className="fill-amber-400 text-amber-400" />{truck.reviews ? `${truck.rating.toFixed(1)} (${truck.reviews})` : "New"}</span>
        </div>
      </div>
    </button>
  );
}

export default function TruckBrowse() {
  const [, setQ] = useSearchParams();
  const [meta, setMeta] = useState({ states: [] });
  const [f, setF] = useState({ q: "", category: "", state: "", start: "", end: "", withDriver: false, maxPrice: "", sort: "new" });
  const [data, setData] = useState({ trucks: [], page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => { api("/trucks/meta").then(setMeta).catch(() => {}); }, []);

  const load = async (page = 1) => {
    setLoading(true); setErr("");
    const qs = new URLSearchParams({ page });
    Object.entries(f).forEach(([k, v]) => v && qs.set(k, v === true ? "1" : v));
    if (!(f.start && f.end)) { qs.delete("start"); qs.delete("end"); } // availability needs both dates
    try {
      const d = await api(`/trucks?${qs}`);
      setData((cur) => ({ ...d, trucks: page > 1 ? [...cur.trucks, ...d.trucks] : d.trucks }));
    } catch (x) { setErr(x.message); }
    setLoading(false);
  };
  useEffect(() => { const t = setTimeout(() => load(1), 350); return () => clearTimeout(t); }, [JSON.stringify(f)]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-brand-900 p-6 text-white sm:p-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Truck />Rent a truck</h2>
        <p className="mb-5 mt-1 text-brand-100">From pickups to tippers and tankers. Pick your dates and see what is free.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="relative sm:col-span-2">
            <Search size={16} className="absolute left-3 top-3.5 text-slate-400" />
            <input className="input !pl-9 text-slate-900" placeholder="Search trucks, e.g. Mack tipper" value={f.q} onChange={set("q")} aria-label="Search trucks" />
          </label>
          <select className="input text-slate-900" value={f.state} onChange={set("state")} aria-label="State">
            <option value="">All states</option>{meta.states.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <input type="date" className="input text-slate-900" min={todayISO()} value={f.start} onChange={set("start")} aria-label="From date" />
          <input type="date" className="input text-slate-900" min={f.start || todayISO()} value={f.end} onChange={set("end")} aria-label="To date" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[["", "All"], ...CATEGORIES].map(([k, l]) => (
          <button key={k} onClick={() => setF({ ...f, category: k })}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${f.category === k ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white"}`}>{l}</button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={f.withDriver} onChange={set("withDriver")} />With driver</label>
        <label className="flex items-center gap-2 font-semibold">Max ₦/day<input type="number" min="0" className="input !w-32 !py-1.5" value={f.maxPrice} onChange={set("maxPrice")} /></label>
        <select className="input !w-auto !py-1.5" value={f.sort} onChange={set("sort")} aria-label="Sort">{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <span className="ml-auto text-slate-500">{data.total} truck{data.total === 1 ? "" : "s"}</span>
      </div>

      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {!loading && !data.trucks.length && (
        <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
          <Truck size={40} className="mb-3 text-brand-600" /><p className="font-bold">No trucks match</p><p className="text-sm text-slate-500">Try other dates, a different state or fewer filters.</p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{data.trucks.map((t) => <TruckCard key={t._id} truck={t} onOpen={() => setOpen(t._id)} />)}</div>
      {loading && <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />}
      {!loading && data.page < data.pages && <button className="btn-ghost mx-auto" onClick={() => load(data.page + 1)}>Load more</button>}

      {open && <TruckDetail truckId={open} defaults={{ start: f.start, end: f.end }} onClose={() => setOpen(null)} onBooked={() => { setOpen(null); setQ({ tab: "rentals" }); }} />}
    </div>
  );
}