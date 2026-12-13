// client/src/components/TruckDetail.jsx : one truck, its owner, and the booking form
import { useEffect, useState } from "react";
import { MapPin, Star, X } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import { Err, Field } from "./ui.jsx";
import PartyCard from "./PartyCard.jsx";
import { ZoomPhoto } from "./PhotoViewer.jsx";
import { categoryLabel, fmtDay, naira, todayISO } from "./rentalUi.jsx";

const Spec = ({ label, value }) => value ? <div><dt className="text-xs text-slate-500">{label}</dt><dd className="font-semibold capitalize text-slate-800">{value}</dd></div> : null;
const Line = ({ label, value, strong, minus }) => value === 0 && !strong ? null : (
  <div className={`flex justify-between py-0.5 text-sm ${strong ? "border-t border-brand-200 pt-2 text-base font-extrabold text-brand-700" : "text-slate-600"}`}>
    <span>{label}</span><span>{minus ? "−" : ""}{naira(value)}</span>
  </div>
);

export default function TruckDetail({ truckId, defaults = {}, onClose, onBooked }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [photo, setPhoto] = useState(0);
  const [f, setF] = useState({ start: defaults.start || "", end: defaults.end || "", withDriver: false, purpose: "", paymentMethod: "transfer" });
  const [quote, setQuote] = useState(null);
  const [qErr, setQErr] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/trucks/${truckId}`).then(setData).catch((x) => setErr(x.message));
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [truckId]);

  // Price and availability come from the server, so the number you see is the number you pay
  useEffect(() => {
    setQuote(null); setQErr("");
    if (!f.start || !f.end || f.end < f.start) return;
    api(`/trucks/${truckId}/quote`, { method: "POST", body: { start: f.start, end: f.end, withDriver: f.withDriver } }).then(setQuote).catch((x) => setQErr(x.message));
  }, [f.start, f.end, f.withDriver]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const t = data?.truck;

  const book = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await api("/rentals", { method: "POST", body: { truckId, ...f } }); onBooked(); } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Truck details">
      <div className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">{t?.title || "Truck"}</h2>
            {t && <p className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} />{[t.location?.address, t.location?.city, t.location?.state].filter(Boolean).join(", ")}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <Err msg={!t ? err : ""} />
        {!t && !err && <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />}

        {t && (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <div className="space-y-5">
              <ZoomPhoto src={t.photos[photo]} alt={t.title} caption={t.title} className="h-72 w-full rounded-2xl bg-slate-100" />
              {t.photos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto">{t.photos.map((p, i) => (
                  <button key={p} onClick={() => setPhoto(i)} aria-label={`Photo ${i + 1}`} className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${i === photo ? "border-brand-600" : "border-transparent"}`}><img src={p} alt="" className="h-full w-full object-cover" /></button>))}
                </div>
              )}

              <dl className="grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-3">
                <Spec label="Type" value={categoryLabel(t.category)} />
                <Spec label="Capacity" value={t.capacityTonnes ? `${t.capacityTonnes} tonnes` : ""} />
                <Spec label="Make and model" value={[t.make, t.model].filter(Boolean).join(" ")} />
                <Spec label="Year" value={t.year} /><Spec label="Gearbox" value={t.transmission} /><Spec label="Fuel" value={t.fuel} />
                <Spec label="Rental length" value={`${t.minDays} to ${t.maxDays} days`} />
                <Spec label="Security deposit" value={t.securityDeposit ? naira(t.securityDeposit) : ""} />
                <Spec label="Weekly discount" value={t.weeklyDiscountPct ? `${t.weeklyDiscountPct}% off 7+ days` : ""} />
              </dl>
              {t.features?.length > 0 && <div className="flex flex-wrap gap-2">{t.features.map((x) => <span key={x} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">{x}</span>)}</div>}
              {t.description && <p className="text-sm leading-relaxed text-slate-600">{t.description}</p>}
              <div><p className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-700">Owner</p><PartyCard person={t.owner} role="owner" /></div>
            </div>

            <form onSubmit={book} className="h-fit space-y-1 rounded-2xl border border-brand-200 p-5 lg:sticky lg:top-0">
              <p className="text-2xl font-extrabold text-brand-700">{naira(t.pricePerDay)}<span className="text-sm font-semibold text-slate-400"> / day</span></p>
              <p className="flex items-center gap-1 pb-2 text-sm text-slate-500"><Star size={14} className="fill-amber-400 text-amber-400" />{t.reviews ? `${t.rating.toFixed(1)} · ${t.reviews} review${t.reviews > 1 ? "s" : ""}` : "No reviews yet"}</p>

              {data.bookedRanges.length > 0 && <p className="mb-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Already booked: {data.bookedRanges.map((r) => `${fmtDay(r.start)} to ${fmtDay(r.end)}`).join(" · ")}</p>}

              {!user.livenessVerified ? (
                <p className="rounded-xl bg-brand-50 p-4 text-sm">Complete the face check in <a href="/dashboard?tab=profile" className="font-bold text-brand-700">Profile</a> before renting.</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="From"><input required type="date" className="input" min={todayISO()} value={f.start} onChange={set("start")} /></Field>
                    <Field label="To"><input required type="date" className="input" min={f.start || todayISO()} value={f.end} onChange={set("end")} /></Field>
                  </div>
                  {t.driverAvailable && <label className="mb-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.withDriver} onChange={set("withDriver")} />Add a driver (+{naira(t.driverFeePerDay)}/day)</label>}
                  <Field label="What will you use it for?"><textarea className="input" rows={2} maxLength={500} value={f.purpose} onChange={set("purpose")} /></Field>
                  <Field label="Payment to owner"><select className="input" value={f.paymentMethod} onChange={set("paymentMethod")}><option value="transfer">Bank transfer</option><option value="cash">Cash</option></select></Field>

                  <Err msg={qErr || err} />
                  {quote && (
                    <div className="mb-3 rounded-xl bg-brand-50 p-4">
                      <Line label={`${naira(quote.rate)} × ${quote.days} day${quote.days > 1 ? "s" : ""}`} value={quote.subtotal} />
                      <Line label="Weekly discount" value={quote.discount} minus />
                      <Line label="Driver" value={quote.driverFee} />
                      <Line label="Total rental" value={quote.total} strong />
                      {quote.deposit > 0 && <p className="mt-1 text-xs text-slate-500">Plus a refundable deposit of {naira(quote.deposit)}.</p>}
                      {!quote.available && <p className="mt-2 text-sm font-bold text-red-600">Not available on these dates.</p>}
                    </div>
                  )}
                  <button className="btn w-full" disabled={busy || !quote?.available}>{busy ? "Sending…" : quote?.instantBook ? "Book now" : "Request to rent"}</button>
                  <p className="pt-1 text-center text-xs text-slate-500">{t.instantBook ? "Instant booking: confirmed straight away." : "You pay the owner only after they approve."}</p>
                </>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}