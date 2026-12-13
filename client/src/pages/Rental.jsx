// client/src/pages/Rentals.jsx : "My rentals" (as="renter") and "Rental requests" (as="owner")
import { useEffect, useState } from "react";
import { useAuth } from "../App.jsx";
import { ChevronRight, Inbox } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import RentalDetail from "../components/RentalDetail.jsx";
import { RENTAL_STATUSES, RentalStatus, fmtDay, naira, rentalLabel } from "../components/rentalUi.jsx";

export default function Rentals({ as = "renter" }) {
  const { user } = useAuth();
  const isOwner = as === "owner";
  const [status, setStatus] = useState("");
  const [data, setData] = useState({ rentals: [], counts: {}, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);

  const load = async (page = 1) => {
    setLoading(true);
    try {
      const d = await api(`/rentals?as=${as}&page=${page}${status ? `&status=${status}` : ""}`);
      setData((cur) => ({ ...d, rentals: page > 1 ? [...cur.rentals, ...d.rentals] : d.rentals }));
    } catch (x) { setErr(x.message); }
    setLoading(false);
  };
  useEffect(() => { load(1); }, [status, as]);

  // Real time: any change to one of my rentals refreshes the list
  useEffect(() => {
    const s = getSocket(), refresh = () => load(1);
    s.on("rental:requested", refresh); s.on("rental:updated", refresh);
    return () => { s.off("rental:requested", refresh); s.off("rental:updated", refresh); };
  }, [status, as]);

  const total = Object.values(data.counts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setStatus("")} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${!status ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white"}`}>All ({total})</button>
        {RENTAL_STATUSES.filter((s) => data.counts[s]).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${status === s ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white"}`}>
            {rentalLabel(s)} ({data.counts[s]})
          </button>
        ))}
      </div>
      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

      {!loading && !data.rentals.length && (
        <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
          <Inbox size={40} className="mb-3 text-brand-600" /><p className="font-bold">{isOwner ? "No rental requests yet" : "You have not rented a truck yet"}</p>
          <p className="max-w-xs text-sm text-slate-500">{isOwner ? "Requests for your trucks appear here instantly." : "Find a truck in Rent a truck and your bookings will show here."}</p>
        </div>
      )}

      <ul className="space-y-3">
        {data.rentals.map((r) => {
          const who = isOwner ? r.renter : r.owner;
          return (
            <li key={r._id}>
              <button onClick={() => setOpen(r._id)} className={`flex w-full items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md ${isOwner && r.status === "requested" ? "border-amber-300" : "border-slate-100 hover:border-brand-200"}`}>
                <img src={r.truckSnapshot?.photo} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-900">{r.truckSnapshot?.title}</p>
                  <p className="text-sm text-slate-600">{fmtDay(r.start)} to {fmtDay(r.end)} · {r.pricing.days} day{r.pricing.days > 1 ? "s" : ""}</p>
                  <p className="truncate text-xs text-slate-500">{isOwner ? "Renter" : "Owner"}: {who ? `${who.firstName} ${who.lastName}` : "—"}{r.withDriver && " · with driver"}</p>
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
      {open && <RentalDetail rentalId={open} role={isOwner ? "owner" : "renter"} onClose={() => setOpen(null)} onChanged={() => load(1)} />}
    </div>
  );
}