// client/src/pages/MyTrucks.jsx : the owner's fleet (drivers and agents)
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarOff, Pause, Pencil, Play, Plus, Trash2, Truck, X } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import TruckForm from "../components/TruckForm.jsx";
import { Err } from "../components/ui.jsx";
import { TruckStatus, categoryLabel, fmtDay, naira, todayISO } from "../components/rentalUi.jsx";

function BlockDates({ truck, onChange }) {
  const [r, setR] = useState({ start: "", end: "", note: "" });
  const [err, setErr] = useState("");
  const add = async (e) => {
    e.preventDefault(); setErr("");
    try { onChange((await api(`/trucks/${truck._id}/block`, { method: "POST", body: r })).truck); setR({ start: "", end: "", note: "" }); } catch (x) { setErr(x.message); }
  };
  const remove = async (id) => onChange((await api(`/trucks/${truck._id}/block/${id}`, { method: "DELETE" })).truck);
  return (
    <div className="mt-3 rounded-xl bg-slate-50 p-3">
      <p className="mb-2 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-slate-500"><CalendarOff size={13} />Dates you are unavailable</p>
      <Err msg={err} />
      {truck.blocked?.map((b) => (
        <p key={b._id} className="flex items-center justify-between py-0.5 text-sm">{fmtDay(b.start)} to {fmtDay(b.end)}{b.note && ` · ${b.note}`}
          <button onClick={() => remove(b._id)} aria-label="Remove blocked dates" className="text-slate-400 hover:text-red-600"><X size={14} /></button></p>))}
      <form onSubmit={add} className="mt-2 flex flex-wrap gap-2">
        <input required type="date" min={todayISO()} className="input !w-40 !py-1.5" value={r.start} onChange={(e) => setR({ ...r, start: e.target.value })} aria-label="Block from" />
        <input required type="date" min={r.start || todayISO()} className="input !w-40 !py-1.5" value={r.end} onChange={(e) => setR({ ...r, end: e.target.value })} aria-label="Block to" />
        <input className="input !w-40 !py-1.5" placeholder="Note (optional)" value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} />
        <button className="btn-ghost !py-1.5">Block</button>
      </form>
    </div>
  );
}

export default function MyTrucks() {
  const { user } = useAuth();
  const [, setQ] = useSearchParams();
  const [trucks, setTrucks] = useState(null);
  const [form, setForm] = useState(null); // null | "new" | truck
  const [openBlock, setOpenBlock] = useState(null);
  const [err, setErr] = useState("");

  const load = () => api("/trucks/mine").then((d) => setTrucks(d.trucks)).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, []);
  const replace = (t) => setTrucks((list) => list.map((x) => (x._id === t._id ? { ...x, ...t } : x)));

  const toggleStatus = (t) => api(`/trucks/${t._id}/status`, { method: "PATCH", body: { status: t.status === "active" ? "paused" : "active" } }).then((d) => replace(d.truck)).catch((x) => setErr(x.message));
  const remove = (t) => window.confirm(`Remove "${t.title}"?`) && api(`/trucks/${t._id}`, { method: "DELETE" }).then(load).catch((x) => setErr(x.message));

  if (!user.livenessVerified) return <div className="rounded-2xl bg-brand-50 p-8 text-center"><p className="font-bold">Face liveness check required</p><p className="mb-3 text-sm text-slate-500">Owners must complete it before listing trucks.</p><a className="btn" href="/dashboard?tab=profile">Go to Profile</a></div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-slate-500">List trucks and earn when people rent them.</p>
        <button className="btn" onClick={() => setForm("new")}><Plus size={16} />List a truck</button>
      </div>
      <Err msg={err} />

      {trucks && !trucks.length && (
        <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
          <Truck size={40} className="mb-3 text-brand-600" /><p className="font-bold">No trucks listed yet</p><p className="max-w-xs text-sm text-slate-500">Add your first truck. An admin reviews it, then it goes live for renters.</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {trucks?.map((t) => (
          <article key={t._id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="flex gap-4">
              <img src={t.photos[0]} alt="" className="h-24 w-32 shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2"><p className="truncate font-extrabold">{t.title}</p><TruckStatus status={t.status} /></div>
                <p className="text-sm text-slate-500">{categoryLabel(t.category)} · {t.plateNumber}</p>
                <p className="mt-1 text-lg font-extrabold text-brand-700">{naira(t.pricePerDay)}<span className="text-xs font-semibold text-slate-400">/day</span></p>
                <p className="text-xs text-slate-500">{t.completedRentals} completed · {t.reviews ? `★ ${t.rating.toFixed(1)}` : "No reviews"}</p>
              </div>
            </div>
            {t.status === "rejected" && t.adminNote && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">Not approved: {t.adminNote}. Edit and resubmit.</p>}
            {t.pendingRequests > 0 && <button onClick={() => setQ({ tab: "requests" })} className="mt-3 w-full rounded-lg bg-amber-50 p-2 text-sm font-bold text-amber-800">{t.pendingRequests} rental request{t.pendingRequests > 1 ? "s" : ""} waiting</button>}

            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-ghost !px-3 !py-1.5" onClick={() => setForm(t)}><Pencil size={14} />Edit</button>
              {["active", "paused"].includes(t.status) && <button className="btn-ghost !px-3 !py-1.5" onClick={() => toggleStatus(t)}>{t.status === "active" ? <><Pause size={14} />Pause</> : <><Play size={14} />Resume</>}</button>}
              <button className="btn-ghost !px-3 !py-1.5" onClick={() => setOpenBlock(openBlock === t._id ? null : t._id)}><CalendarOff size={14} />Availability</button>
              <button className="btn-ghost !border-red-200 !px-3 !py-1.5 !text-red-600" onClick={() => remove(t)} aria-label="Remove truck"><Trash2 size={14} /></button>
            </div>
            {openBlock === t._id && <BlockDates truck={t} onChange={replace} />}
          </article>
        ))}
      </div>

      {form && <TruckForm truck={form === "new" ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
    </div>
  );
}