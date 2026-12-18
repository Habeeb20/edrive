// client/src/components/StudentGate.jsx : the 12-digit student card step shown before a student ride can be booked
import { useEffect, useState } from "react";
import { GraduationCap } from "lucide-react";
import { api } from "../api.js";
import { Err, Field } from "./ui.jsx";
import StudentCard from "./StudentCard.jsx";

const groups = (v) => v.replace(/\D/g, "").slice(0, 12).replace(/(\d{4})(?=\d)/g, "$1 ");

/** Small bar shown above the booking form once the card is verified. */
export function StudentBar({ info, onUnlink }) {
  const s = info.student;
  const change = async () => { await api("/student/me", { method: "DELETE" }).catch(() => {}); onUnlink(); };
  return (
    <div className="mb-4 flex items-center gap-3 rounded-xl bg-sky-50 p-3 text-sm">
      {s.photo ? <img src={s.photo} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-100 font-bold text-sky-700">{s.fullName?.[0]}</span>}
      <div className="min-w-0 flex-1"><p className="truncate font-bold text-slate-900">{s.fullName}</p><p className="truncate text-xs text-slate-500">{s.institution} · {info.discountPct}% student discount</p></div>
      <button type="button" onClick={change} className="text-xs font-bold text-sky-700 underline">Change card</button>
    </div>
  );
}

export default function StudentGate({ onVerified }) {
  const [loading, setLoading] = useState(true);
  const [linked, setLinked] = useState(null);   // a card was found but is no longer valid
  const [verified, setVerified] = useState(null); // just verified: confirm before booking
  const [discountPct, setDiscountPct] = useState(10);
  const [card, setCard] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { // a card that is still valid goes straight to booking
    api("/student/me").then((d) => {
      setDiscountPct(d.discountPct);
      if (d.linked && d.valid) onVerified(d);
      else if (d.linked) setLinked(d);
    }).catch((x) => setErr(x.message)).finally(() => setLoading(false));
  }, []);

  const verify = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { setVerified(await api("/student/verify", { method: "POST", body: { cardNumber: card.replace(/\s/g, "") } })); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const useAnother = async () => { await api("/student/me", { method: "DELETE" }).catch(() => {}); setVerified(null); setLinked(null); setCard(""); };

  if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;

  if (verified) {
    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold">Is this you?</h2>
        <StudentCard student={verified.student} />
        <p className="rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-800">Great. You get {verified.discountPct}% off the normal fare on every ride.</p>
        <div className="flex gap-2"><button className="btn flex-1" onClick={() => onVerified(verified)}>Yes, continue to book</button><button className="btn-ghost" onClick={useAnother}>Not me</button></div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-100 text-sky-700"><GraduationCap /></span>
        <div><h2 className="text-xl font-extrabold">Student ride</h2><p className="text-sm text-slate-500">Enter your student card number to get {discountPct}% off.</p></div>
      </div>
      {linked && (
        <div className="mb-4 space-y-3">
          <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">Your linked student card cannot be used right now: {linked.reason}</p>
          <StudentCard student={linked.student} compact />
        </div>
      )}
      <Err msg={err} />
      <form onSubmit={verify}>
        <Field label="Student card number (12 digits)">
          <input className="input text-lg font-bold tracking-widest" inputMode="numeric" autoComplete="off" placeholder="0000 0000 0000" value={card} onChange={(e) => setCard(groups(e.target.value))} aria-describedby="card-help" />
        </Field>
        <p id="card-help" className="-mt-2 mb-4 text-xs text-slate-500">We check the card with the student platform. Each card can be used on one eDrive account.</p>
        <button className="btn w-full" disabled={busy || card.replace(/\s/g, "").length !== 12}>{busy ? "Checking card…" : "Verify student card"}</button>
      </form>
      {linked && <button className="btn-ghost mt-3 w-full" onClick={useAnother}>Use a different card</button>}
    </div>
  );
}