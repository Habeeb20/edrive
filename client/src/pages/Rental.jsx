// client/src/pages/Rental.jsx : "My truck bookings & chats": the trucks I rent from other people.
// Messages from the owner show here as a preview on each booking, and in full inside the booking (chat).
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronRight, MessageSquare, Truck } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";
import RentalDetail from "../components/RentalDetail.jsx";
import { RENTAL_STATUSES, RentalStatus, fmtDay, naira, rentalLabel } from "../components/rentalUi.jsx";

const ago = (d) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(d)) / 1000));
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
};

export default function Rental() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const [data, setData] = useState({ rentals: [], counts: {}, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);

  const load = async (page = 1) => {
    try {
      const d = await api(`/rentals?as=renter&page=${page}${status ? `&status=${status}` : ""}`);
      setData((cur) => ({ ...d, rentals: page > 1 ? [...cur.rentals, ...d.rentals] : d.rentals }));
    } catch (x) { setErr(x.message); }
    setLoading(false);
  };
  useEffect(() => { setLoading(true); load(1); }, [status]);

  // Real time: status changes and new chat messages refresh the list
  useEffect(() => {
    const s = getSocket(), refresh = () => load(1);
    s.on("rental:updated", refresh); s.on("rental:message", refresh);
    return () => { s.off("rental:updated", refresh); s.off("rental:message", refresh); };
  }, [status]);

  // Notifications link here with ?open=<rentalId>
  useEffect(() => { const id = params.get("open"); if (id) setOpen(id); }, [params]);
  const close = () => { setOpen(null); if (params.get("open")) { params.delete("open"); setParams(params, { replace: true }); } };

  const total = Object.values(data.counts).reduce((a, b) => a + b, 0);
  const chip = (on) => `rounded-full border px-4 py-1.5 text-sm font-semibold ${on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white"}`;

  return (
    <div className="space-y-5">
      <p className="rounded-2xl bg-brand-50 p-4 text-sm text-slate-600">
        Open a booking to <b>chat with the owner</b>, see the pickup address and plate number once approved, and follow payment, handover and return.
        New messages also appear in the bell at the top.
      </p>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setStatus("")} className={chip(!status)}>All ({total})</button>
        {RENTAL_STATUSES.filter((s) => data.counts[s]).map((s) => <button key={s} onClick={() => setStatus(s)} className={chip(status === s)}>{rentalLabel(s)} ({data.counts[s]})</button>)}
      </div>
      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

      {!loading && !data.rentals.length && (
        <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
          <Truck size={40} className="mb-3 text-brand-600" /><p className="font-bold">You have not rented a truck yet</p>
          <p className="max-w-xs text-sm text-slate-500">Open “Find a truck to rent”, pick your dates and send a request. Your bookings and chats show here.</p>
        </div>
      )}

      <ul className="space-y-3">
        {data.rentals.map((r) => {
          const m = r.lastMessage, mine = m && String(m.from) === String(user._id);
          return (
            <li key={r._id}>
              <button onClick={() => setOpen(r._id)} className="flex w-full items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:border-brand-200 hover:shadow-md">
                <img src={r.truckSnapshot?.photo} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-900">{r.truckSnapshot?.title}</p>
                  <p className="text-sm text-slate-600">{fmtDay(r.start)} to {fmtDay(r.end)} · {r.pricing.days} day{r.pricing.days > 1 ? "s" : ""}</p>
                  <p className="truncate text-xs text-slate-500">Owner: <b className="text-slate-700">{r.owner ? `${r.owner.firstName} ${r.owner.lastName}` : "—"}</b>{r.withDriver && " · with driver"}</p>
                  {m && (
                    <p className={`mt-1 flex items-center gap-1.5 truncate text-sm ${mine ? "text-slate-500" : "font-semibold text-brand-700"}`}>
                      <MessageSquare size={13} className="shrink-0" />
                      <span className="truncate">{mine ? "You: " : `${r.owner?.firstName}: `}{m.text}</span>
                      <span className="shrink-0 text-xs font-normal text-slate-400">· {ago(m.at)}</span>
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right"><p className="text-lg font-extrabold">{naira(r.pricing.total)}</p><RentalStatus status={r.status} /></div>
                <ChevronRight size={18} className="shrink-0 text-slate-300" />
              </button>
            </li>
          );
        })}
      </ul>

      {loading && <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />}
      {!loading && data.page < data.pages && <button className="btn-ghost mx-auto" onClick={() => load(data.page + 1)}>Load more</button>}
      {open && <RentalDetail rentalId={open} role="renter" onClose={close} onChanged={() => load(1)} />}
    </div>
  );
}