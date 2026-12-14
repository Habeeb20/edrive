// client/src/components/RentalDetail.jsx : one rental: details, the other person, actions for your role, chat, timeline
import { useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";
import { Err } from "./ui.jsx";
import PartyCard from "./PartyCard.jsx";
import { ZoomPhoto } from "./PhotoViewer.jsx";
import { RentalStatus, categoryLabel, fmtDay, fmtStamp, naira, rentalLabel } from "./rentalUi.jsx";

const Row = ({ label, children, strong }) => children === undefined || children === null || children === "" ? null : (
  <div className="flex justify-between gap-4 py-1 text-sm"><span className="text-slate-500">{label}</span><span className={`text-right ${strong ? "text-lg font-extrabold text-brand-700" : "font-semibold"}`}>{children}</span></div>
);
const Section = ({ title, children }) => <section className="border-t border-slate-100 pt-4"><h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-brand-700">{title}</h3>{children}</section>;

export default function RentalDetail({ rentalId, role, onClose, onChanged }) {
  const { user } = useAuth();
  const isOwner = role === "owner";
  const [r, setR] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [deduction, setDeduction] = useState("");
  const [stars, setStars] = useState(5);
  const [review, setReview] = useState("");
  const box = useRef();

  const load = () => api(`/rentals/${rentalId}`).then((d) => setR(d.rental)).catch((x) => setErr(x.message));
  useEffect(() => {
    load(); api(`/rentals/${rentalId}/messages`).then((d) => setMsgs(d.messages)).catch(() => {});
    const s = getSocket();
    const upd = (e) => { if (e.rentalId === rentalId) { load(); onChanged?.(); } };
    const msg = (m) => String(m.rental) === rentalId && setMsgs((x) => (x.some((y) => y._id === m._id) ? x : [...x, m]));
    const esc = (e) => e.key === "Escape" && onClose();
    s.on("rental:updated", upd); s.on("rental:message", msg); window.addEventListener("keydown", esc);
    return () => { s.off("rental:updated", upd); s.off("rental:message", msg); window.removeEventListener("keydown", esc); };
  }, [rentalId]);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [msgs]);

  const act = async (path, body = {}) => {
    setBusy(true); setErr("");
    try { await api(`/rentals/${rentalId}/${path}`, { method: "POST", body }); await load(); onChanged?.(); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const send = async (e) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(""); try { await api(`/rentals/${rentalId}/messages`, { method: "POST", body: { text: t } }); } catch (x) { setErr(x.message); } };

  const p = r?.pricing, other = r && (isOwner ? r.renter : r.owner), t = r?.truck;
  const chatOn = r && ["requested", "approved", "active", "returned", "completed"].includes(r.status);
  const rated = r && (isOwner ? r.renterRating : r.truckRating);
  const Btn = ({ children, onClick, ghost, danger, disabled }) => <button disabled={busy || disabled} onClick={onClick} className={`${ghost ? "btn-ghost" : "btn"} !py-2 ${danger ? (ghost ? "!border-red-200 !text-red-600" : "!bg-red-600") : ""}`}>{children}</button>;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Rental details">
      <div className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div><h2 className="text-xl font-extrabold">{r?.truckSnapshot?.title || "Rental"}</h2>{r && <p className="text-sm text-slate-500">#{r._id.slice(-6).toUpperCase()} · {fmtDay(r.start)} to {fmtDay(r.end)}</p>}</div>
          <div className="flex items-center gap-2">{r && <RentalStatus status={r.status} />}<button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button></div>
        </div>
        <Err msg={err} />
        {!r && !err && <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />}

        {r && (
          <div className="space-y-4">
            {/* ---- actions for this role and status ---- */}
            {isOwner && r.status === "requested" && (
              <div className="rounded-2xl bg-amber-50 p-4"><p className="mb-3 text-sm font-bold text-amber-900">{r.renter?.firstName} wants this truck. Approve or decline.</p>
                <div className="flex flex-wrap gap-2"><Btn onClick={() => act("approve")}>Approve</Btn>
                  <input className="input !w-48 !py-2" placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} /><Btn ghost danger onClick={() => act("decline", { reason })}>Decline</Btn></div></div>
            )}
            {isOwner && r.status === "approved" && (
              <div className="space-y-3 rounded-2xl bg-sky-50 p-4 text-sm">
                <p className="font-bold text-sky-900">{r.paymentStatus === "paid" ? "Payment confirmed. Hand the truck over on the start date." : `Collect ${naira(p.total)}${p.deposit ? ` plus the ${naira(p.deposit)} deposit` : ""} (${r.paymentMethod}), then confirm it here.`}</p>
                <div className="flex flex-wrap gap-2">{r.paymentStatus !== "paid" && <Btn onClick={() => act("confirm-payment")}>I received payment</Btn>}
                  <Btn disabled={r.paymentStatus !== "paid"} onClick={() => act("handover")}>Hand over truck</Btn><Btn ghost danger onClick={() => act("cancel", { reason: "Cancelled by owner" })}>Cancel booking</Btn></div></div>
            )}
            {isOwner && r.status === "active" && <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-50 p-4"><p className="text-sm font-bold">On rent until {fmtDay(r.end)}.</p><Btn onClick={() => act("return")}>Mark returned</Btn></div>}
            {isOwner && r.status === "returned" && (
              <div className="rounded-2xl bg-violet-50 p-4 text-sm"><p className="mb-2 font-bold">Truck is back{r.lateFee ? `: ${r.lateDays} late day(s), late fee ${naira(r.lateFee)} (settle with the renter or deduct below).` : "."}</p>
                <div className="flex flex-wrap items-center gap-2"><input type="number" min="0" max={p.deposit} className="input !w-44 !py-2" placeholder={`Deduct from deposit (max ${naira(p.deposit)})`} value={deduction} onChange={(e) => setDeduction(e.target.value)} />
                  <input className="input !w-48 !py-2" placeholder="Note" value={reason} onChange={(e) => setReason(e.target.value)} /><Btn onClick={() => act("complete", { deduction, note: reason })}>Close rental</Btn></div></div>
            )}
            {!isOwner && ["requested", "approved"].includes(r.status) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4 text-sm"><p>{r.status === "requested" ? "Waiting for the owner to respond." : r.paymentStatus === "paid" ? "Payment confirmed. Collect the truck on the start date." : `Approved. Pay the owner ${naira(p.total)}${p.deposit ? ` + ${naira(p.deposit)} deposit` : ""} (${r.paymentMethod}).`}</p>
                {r.paymentStatus !== "paid" && <Btn ghost danger onClick={() => act("cancel", { reason: "Cancelled by renter" })}>Cancel</Btn>}</div>
            )}
            {["declined", "cancelled"].includes(r.status) && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{r.status === "declined" ? `Declined${r.declineReason ? `: ${r.declineReason}` : "."}` : `Cancelled by the ${r.cancelledBy}${r.cancellationReason ? `: ${r.cancellationReason}` : "."}`}</p>}
            {r.status === "completed" && !rated && (
              <div className="rounded-2xl bg-brand-50 p-4 text-center"><p className="mb-1 text-sm font-bold">{isOwner ? "Rate the renter" : "Rate the truck and owner"}</p>
                <div className="flex justify-center gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${n} stars`} onClick={() => setStars(n)} className={`text-3xl ${n <= stars ? "text-amber-400" : "text-slate-300"}`}>★</button>)}</div>
                <input className="input mt-2" placeholder="Review (optional)" value={review} onChange={(e) => setReview(e.target.value)} /><div className="mt-2"><Btn onClick={() => act("rate", { rating: stars, review })}>Submit rating</Btn></div></div>
            )}

            {/* ---- the other person ---- */}
            {other && <Section title={isOwner ? "Renter" : "Truck owner"}><PartyCard person={other} role={isOwner ? "client" : "owner"} /></Section>}

            {/* ---- truck and dates ---- */}
            <Section title="Truck">
              <div className="flex gap-4">{r.truckSnapshot?.photo && <ZoomPhoto src={t?.photos?.[0] || r.truckSnapshot.photo} alt={r.truckSnapshot.title} className="h-20 w-28 shrink-0 rounded-xl" />}
                <div className="min-w-0 flex-1"><Row label="Type">{categoryLabel(r.truckSnapshot?.category)}</Row><Row label="Make and model">{[t?.make, t?.model, t?.year].filter(Boolean).join(" ")}</Row><Row label="Capacity">{t?.capacityTonnes ? `${t.capacityTonnes} tonnes` : ""}</Row>
                  <Row label="Plate number">{t?.plateNumber}</Row><Row label="Pickup location">{[t?.location?.address, t?.location?.city, t?.location?.state].filter(Boolean).join(", ")}</Row></div></div>
              <div className="mt-2"><Row label="Rental period">{fmtDay(r.start)} to {fmtDay(r.end)}</Row><Row label="Driver">{r.withDriver ? "Included" : "Self-drive"}</Row><Row label="Purpose">{r.purpose}</Row>
                <Row label="Handed over">{r.handoverAt && fmtStamp(r.handoverAt)}</Row><Row label="Returned">{r.returnedAt && fmtStamp(r.returnedAt)}</Row></div>
            </Section>

            <Section title="Price and payment">
              <Row label={`${naira(p.rate)} × ${p.days} day${p.days > 1 ? "s" : ""}`}>{naira(p.subtotal)}</Row>
              <Row label="Weekly discount">{p.discount ? `−${naira(p.discount)}` : ""}</Row><Row label="Driver">{p.driverFee ? naira(p.driverFee) : ""}</Row>
              <Row label="Total rental" strong>{naira(p.total)}</Row><Row label="Late fee">{r.lateFee ? naira(r.lateFee) : ""}</Row>
              <Row label="Security deposit">{p.deposit ? `${naira(p.deposit)} (${r.depositStatus})` : ""}</Row><Row label="Deposit deduction">{r.depositDeduction ? naira(r.depositDeduction) : ""}</Row>
              <Row label="Payment"><span className="capitalize">{r.paymentMethod} · {r.paymentStatus}</span></Row><Row label="Closing note">{r.closingNote}</Row>
            </Section>

            {r.status === "completed" && (r.truckRating || r.renterRating) && (
              <Section title="Ratings"><Row label="Truck and owner">{r.truckRating ? `${"★".repeat(r.truckRating)} ${r.truckReview || ""}` : "Not rated"}</Row><Row label="Renter">{r.renterRating ? `${"★".repeat(r.renterRating)} ${r.renterReview || ""}` : "Not rated"}</Row></Section>
            )}

            <Section title="Timeline"><ol className="space-y-1 text-sm">{r.timeline.map((e) => <li key={e._id} className="flex justify-between"><span className="font-semibold">{rentalLabel(e.status)}</span><span className="text-slate-500">{fmtStamp(e.at)}</span></li>)}</ol></Section>

            {chatOn && (
              <Section title={`Chat with the ${isOwner ? "renter" : "owner"}`}>
                <div ref={box} className="mb-2 h-40 space-y-1.5 overflow-auto rounded-xl bg-slate-50 p-3">
                  {!msgs.length && <p className="text-center text-xs text-slate-400">No messages yet.</p>}
                  {msgs.map((m) => <p key={m._id} className={`max-w-[80%] rounded-xl px-3 py-1.5 text-sm ${String(m.from) === String(user._id) ? "ml-auto bg-brand-600 text-white" : "bg-white"}`}>{m.text}</p>)}</div>
                <form onSubmit={send} className="flex gap-2"><input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" maxLength={1000} /><button className="btn" aria-label="Send"><Send size={16} /></button></form>
              </Section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}