// client/src/pages/OwnerRequests.jsx : requests for the trucks I listed.
// Each request shows the rental terms and the renter's full profile straight away, with Approve / Decline right on the card.
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Inbox } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import PartyCard from "../components/PartyCard.jsx";
import RentalDetail from "../components/RentalDetail.jsx";
import { RENTAL_STATUSES, RentalStatus, fmtDay, fmtStamp, naira, rentalLabel } from "../components/rentalUi.jsx";

const Fact = ({ label, children }) =>
  children ? (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-semibold capitalize text-slate-800">{children}</dd>
    </div>
  ) : null;

export default function OwnerRequests() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("requested");
  const [data, setData] = useState({ rentals: [], counts: {} });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const [declining, setDeclining] = useState(null); // { id, reason }
  const [busy, setBusy] = useState(null);
  const firstLoad = useRef(true);

  const load = async () => {
    try {
      const d = await api(`/rentals?as=owner&limit=30${status ? `&status=${status}` : ""}`);
      setData(d);
      // Nothing waiting? Show everything instead of an empty "Awaiting owner" list
      if (firstLoad.current && status === "requested" && !d.counts.requested) setStatus("");
      firstLoad.current = false;
    } catch (x) { setErr(x.message); }
    setLoading(false);
  };
  useEffect(() => { setLoading(true); load(); }, [status]);

  // Real time: a new request or any change refreshes this page
  useEffect(() => {
    const s = getSocket();
    s.on("rental:requested", load); s.on("rental:updated", load);
    return () => { s.off("rental:requested", load); s.off("rental:updated", load); };
  }, [status]);

  // Notifications and emails can link here with ?open=<rentalId>
  useEffect(() => { const id = params.get("open"); if (id) setOpen(id); }, [params]);
  const close = () => { setOpen(null); if (params.get("open")) { params.delete("open"); setParams(params, { replace: true }); } };

  const act = async (id, path, body = {}) => {
    setBusy(id); setErr("");
    try { await api(`/rentals/${id}/${path}`, { method: "POST", body }); setDeclining(null); await load(); }
    catch (x) { setErr(x.message); }
    setBusy(null);
  };

  const total = Object.values(data.counts).reduce((a, b) => a + b, 0);
  const chip = (active) => `rounded-full border px-4 py-1.5 text-sm font-semibold ${active ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white"}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setStatus("")} className={chip(!status)}>All ({total})</button>
        {RENTAL_STATUSES.filter((s) => data.counts[s]).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={chip(status === s)}>{rentalLabel(s)} ({data.counts[s]})</button>
        ))}
      </div>
      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

      {!loading && !data.rentals.length && (
        <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
          <Inbox size={40} className="mb-3 text-brand-600" />
          <p className="font-bold">No requests for your trucks yet</p>
          <p className="max-w-sm text-sm text-slate-500">When someone asks to rent a truck you listed, it appears here instantly, with the renter's full profile.</p>
        </div>
      )}

      {data.rentals.map((r) => (
        <article key={r._id} className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${r.status === "requested" ? "border-amber-300" : "border-slate-100"}`}>
          <header className="flex flex-wrap items-center gap-4 border-b border-slate-100 p-4">
            <img src={r.truckSnapshot?.photo} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-extrabold text-slate-900">{r.truckSnapshot?.title}</p>
              <p className="text-sm text-slate-600">{fmtDay(r.start)} to {fmtDay(r.end)} · {r.pricing.days} day{r.pricing.days > 1 ? "s" : ""}</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-extrabold text-brand-700">{naira(r.pricing.total)}</p>
              {r.status === "requested" && <span className="mr-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-slate-900">NEW</span>}
              <RentalStatus status={r.status} />
            </div>
          </header>

          <div className="grid gap-5 p-4 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-700">The rental</p>
              <dl>
                <Fact label="Requested">{fmtStamp(r.createdAt)}</Fact>
                <Fact label="Period">{`${fmtDay(r.start)} to ${fmtDay(r.end)}`}</Fact>
                <Fact label="Rate">{`${naira(r.pricing.rate)} per day`}</Fact>
                <Fact label="Discount">{r.pricing.discount ? `−${naira(r.pricing.discount)}` : ""}</Fact>
                <Fact label="Driver">{r.withDriver ? `Requested (+${naira(r.pricing.driverFee)})` : "Self-drive"}</Fact>
                <Fact label="Deposit">{r.pricing.deposit ? naira(r.pricing.deposit) : ""}</Fact>
                <Fact label="Payment">{`${r.paymentMethod} · ${r.paymentStatus}`}</Fact>
              </dl>
              {r.purpose && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><b>Purpose:</b> {r.purpose}</p>}
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-700">Who is asking</p>
              <PartyCard person={r.renter} role="client" />
            </div>
          </div>

          <footer className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/60 p-4">
            {r.status === "requested" && declining?.id !== r._id && (
              <>
                <button className="btn !py-2" disabled={busy === r._id} onClick={() => act(r._id, "approve")}>Approve</button>
                <button className="btn-ghost !border-red-200 !py-2 !text-red-600" onClick={() => setDeclining({ id: r._id, reason: "" })}>Decline</button>
              </>
            )}
            {declining?.id === r._id && (
              <>
                <input className="input !w-64 !py-2" placeholder="Reason (optional)" value={declining.reason} onChange={(e) => setDeclining({ ...declining, reason: e.target.value })} />
                <button className="btn !bg-red-600 !py-2" disabled={busy === r._id} onClick={() => act(r._id, "decline", { reason: declining.reason })}>Confirm decline</button>
                <button className="btn-ghost !py-2" onClick={() => setDeclining(null)}>Back</button>
              </>
            )}
            <button className="btn-ghost ml-auto !py-2" onClick={() => setOpen(r._id)}>
              {["approved", "active", "returned"].includes(r.status) ? "Manage and chat" : "Full details and chat"}
            </button>
          </footer>
        </article>
      ))}

      {loading && <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />}
      {open && <RentalDetail rentalId={open} role="owner" onClose={close} onChanged={load} />}
    </div>
  );
}