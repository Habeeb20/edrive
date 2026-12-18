// client/src/pages/MySchedules.jsx : "My posted rides & requests"
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarClock, ChevronRight } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import ScheduleDetail from "../components/ScheduleDetail.jsx";
import { InterestStatus, ScheduleStatus, fmtWhen, naira, shortPlace } from "../components/scheduleUi.jsx";

const SIDES = [["owner", "Rides I posted"], ["passenger", "Rides I asked to join"]];


export default function MySchedules() {
  const [params, setParams] = useSearchParams();
  const [as, setAs] = useState("owner");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);



useEffect(() => {
  setRows(null);          // show loading state instead of stale rows
  let cancelled = false;
  load(as).then((data) => { if (!cancelled) setRows(data); });
  return () => { cancelled = true; };  // ignore late responses from the previous tab
}, [as]);

  const load = () => api(`/schedules/mine?as=${as}`).then((d) => setRows(as === "owner" ? d.schedules : d.interests)).catch((x) => setErr(x.message));
  useEffect(() => { setRows(null); load(); }, [as]);

  useEffect(() => {
    const s = getSocket(), events = ["schedule:interest", "schedule:updated", "schedule:changed"];
    events.forEach((e) => s.on(e, load));
    return () => events.forEach((e) => s.off(e, load));
  }, [as]);

  useEffect(() => { const id = params.get("open"); if (id) setOpen(id); }, [params]);
  const close = () => { setOpen(null); if (params.get("open")) { params.delete("open"); setParams(params, { replace: true }); } };

  const pendingTotal = as === "owner" && rows ? rows.reduce((a, s) => a + (s.pending || 0), 0) : 0;

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Which rides" className="inline-flex rounded-xl bg-slate-100 p-1">
        {SIDES.map(([v, l]) => <button key={v} role="tab" aria-selected={as === v} onClick={() => setAs(v)} className={`rounded-lg px-4 py-2 text-sm font-bold transition ${as === v ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{l}</button>)}
      </div>
      {pendingTotal > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{pendingTotal} passenger request{pendingTotal > 1 ? "s are" : " is"} waiting for your reply.</p>}
      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

      {rows && !rows.length && (
        <div className="grid place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-6 py-16 text-center">
          <CalendarClock size={40} className="mb-3 text-brand-600" /><p className="font-bold">{as === "owner" ? "You have not posted a ride yet" : "You have not asked to join a ride yet"}</p>
          <p className="max-w-xs text-sm text-slate-500">{as === "owner" ? "Use “Find a scheduled ride” and tap Post a ride." : "Browse scheduled rides and send interest in one."}</p>
        </div>
      )}
      {!rows && !err && <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />}

      <ul className="space-y-3">
     {rows
  ?.map((r) => ({ r, s: as === "owner" ? r : r.schedule }))
  .filter(({ s }) => s) // skip rows with no schedule
  .map(({ r, s }) => (
    <li key={r._id}>
      <button
        onClick={() => setOpen(s._id)}
        className={`flex w-full items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md ${as === "owner" && r.pending ? "border-amber-300" : "border-slate-100 hover:border-brand-200"}`}
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-brand-700">{fmtWhen(s.departAt)}</p>
          <p className="truncate font-bold text-slate-900">
            {shortPlace(s.origin?.address)} → {shortPlace(s.destination?.address)}
          </p>
          <p className="text-xs text-slate-500">
            {as === "owner"
              ? `${s.seatsTotal - s.seatsLeft} of ${s.seatsTotal} seats taken · ${naira(s.pricePerSeat)} each`
              : `${r.seats} seat${r.seats > 1 ? "s" : ""} · ${naira(r.amount)} · posted by ${s.owner?.firstName ?? "—"}`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {as === "owner" && r.pending > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-slate-900">{r.pending} new</span>
          )}
          {as === "owner" ? <ScheduleStatus status={s.status} /> : <InterestStatus status={r.status} />}
        </div>
        <ChevronRight size={18} className="shrink-0 text-slate-300" />
      </button>
    </li>
  ))}
      </ul>
      {open && <ScheduleDetail scheduleId={open} onClose={close} onChanged={load} />}
    </div>
  );
}