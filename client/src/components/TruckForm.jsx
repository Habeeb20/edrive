// client/src/components/TruckForm.jsx : list a new truck, or edit one (owners: drivers and agents)
import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { api } from "../api.js";
import { Err, Field } from "./ui.jsx";
import { CATEGORIES } from "./rentalUi.jsx";

const init = (t) => ({
  title: t?.title ?? "", category: t?.category ?? "", make: t?.make ?? "", model: t?.model ?? "", year: t?.year ?? "",
  plateNumber: t?.plateNumber ?? "", capacityTonnes: t?.capacityTonnes ?? "", transmission: t?.transmission ?? "", fuel: t?.fuel ?? "",
  features: t?.features ?? [], description: t?.description ?? "",
  pricePerDay: t?.pricePerDay ?? "", weeklyDiscountPct: t?.weeklyDiscountPct ?? 0, securityDeposit: t?.securityDeposit ?? 0,
  minDays: t?.minDays ?? 1, maxDays: t?.maxDays ?? 30,
  driverAvailable: !!t?.driverAvailable, driverFeePerDay: t?.driverFeePerDay ?? 0, instantBook: !!t?.instantBook,
  state: t?.location?.state ?? "", city: t?.location?.city ?? "", address: t?.location?.address ?? "",
});

const Group = ({ title, children }) => (
  <fieldset className="mb-3">
    <legend className="mb-2 mt-3 text-xs font-bold uppercase tracking-wide text-brand-700">{title}</legend>
    <div className="grid gap-x-4 sm:grid-cols-2">{children}</div>
  </fieldset>
);

export default function TruckForm({ truck, onSaved, onClose }) {
  const editing = !!truck;
  const [meta, setMeta] = useState({ features: [], states: [] });
  const [f, setF] = useState(() => init(truck));
  const [newPhotos, setNewPhotos] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [doc, setDoc] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { api("/trucks/meta").then(setMeta).catch(() => {}); }, []);
  const keep = (truck?.photos || []).filter((p) => !removed.includes(p));
  const previews = useMemo(() => newPhotos.map((file) => URL.createObjectURL(file)), [newPhotos]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const toggle = (x) => setF({ ...f, features: f.features.includes(x) ? f.features.filter((y) => y !== x) : [...f.features, x] });
  const pickPhotos = (e) => setNewPhotos([...e.target.files].slice(0, 6 - keep.length));

  const submit = async (e) => {
    e.preventDefault(); setErr("");
    if (keep.length + newPhotos.length < 1) return setErr("Add at least one photo");
    setBusy(true);
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, k === "features" ? JSON.stringify(v) : String(v)));
    newPhotos.forEach((p) => fd.append("photos", p));
    if (doc) fd.append("registrationDoc", doc);
    if (removed.length) fd.append("removePhotos", JSON.stringify(removed));
    try {
      const d = await api(editing ? `/trucks/${truck._id}` : "/trucks", { method: editing ? "PATCH" : "POST", form: fd });
      onSaved(d.truck);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={editing ? "Edit truck" : "List a truck"}>
      <form onSubmit={submit} className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xl font-extrabold">{editing ? "Edit truck" : "List a truck for rent"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
        </div>
        {!editing && <p className="mb-2 text-sm text-slate-500">An admin reviews every listing before it goes live.</p>}
        <Err msg={err} />

        <Group title="The truck">
          <Field label="Listing title"><input required maxLength={80} className="input" placeholder="e.g. 10-tonne Mack tipper" value={f.title} onChange={set("title")} /></Field>
          <Field label="Type"><select required className="input" value={f.category} onChange={set("category")}><option value="">Select</option>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Make"><input className="input" value={f.make} onChange={set("make")} /></Field>
          <Field label="Model"><input className="input" value={f.model} onChange={set("model")} /></Field>
          <Field label="Year"><input type="number" min="1980" max="2100" className="input" value={f.year} onChange={set("year")} /></Field>
          <Field label="Plate number (private)"><input required className="input uppercase" value={f.plateNumber} onChange={set("plateNumber")} /></Field>
          <Field label="Capacity (tonnes)"><input type="number" min="0" step="0.5" className="input" value={f.capacityTonnes} onChange={set("capacityTonnes")} /></Field>
          <Field label="Gearbox"><select className="input" value={f.transmission} onChange={set("transmission")}><option value="">Select</option><option>manual</option><option>automatic</option></select></Field>
          <Field label="Fuel"><select className="input" value={f.fuel} onChange={set("fuel")}><option value="">Select</option><option>diesel</option><option>petrol</option><option>gas</option><option>electric</option></select></Field>
        </Group>
        <div className="mb-3 flex flex-wrap gap-2">{meta.features.map((x) => (
          <button type="button" key={x} onClick={() => toggle(x)} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${f.features.includes(x) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200"}`}>{x}</button>))}
        </div>
        <Field label="Description"><textarea className="input" rows={3} maxLength={1000} value={f.description} onChange={set("description")} /></Field>

        <Group title="Price and rules">
          <Field label="Price per day (₦)"><input required type="number" min="1000" className="input" value={f.pricePerDay} onChange={set("pricePerDay")} /></Field>
          <Field label="Security deposit (₦)"><input type="number" min="0" className="input" value={f.securityDeposit} onChange={set("securityDeposit")} /></Field>
          <Field label="Weekly discount (%) for 7+ days"><input type="number" min="0" max="50" className="input" value={f.weeklyDiscountPct} onChange={set("weeklyDiscountPct")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Min days"><input type="number" min="1" className="input" value={f.minDays} onChange={set("minDays")} /></Field>
            <Field label="Max days"><input type="number" min="1" className="input" value={f.maxDays} onChange={set("maxDays")} /></Field>
          </div>
          <label className="mb-4 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.driverAvailable} onChange={set("driverAvailable")} />I can provide a driver</label>
          {f.driverAvailable ? <Field label="Driver fee per day (₦)"><input type="number" min="0" className="input" value={f.driverFeePerDay} onChange={set("driverFeePerDay")} /></Field> : <span />}
          <label className="mb-4 flex items-center gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" checked={f.instantBook} onChange={set("instantBook")} />Instant book (confirm requests automatically, no approval step)</label>
        </Group>

        <Group title="Where the truck is picked up">
          <Field label="State"><select required className="input" value={f.state} onChange={set("state")}><option value="">Select</option>{meta.states.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></Field>
          <Field label="City / area"><input required className="input" value={f.city} onChange={set("city")} /></Field>
          <div className="sm:col-span-2"><Field label="Street address (shown to the renter after approval)"><input className="input" value={f.address} onChange={set("address")} /></Field></div>
        </Group>

        <Group title="Photos (1 to 6) and papers">
          <div className="sm:col-span-2">
            <div className="mb-3 flex flex-wrap gap-2">
              {keep.map((p) => (
                <div key={p} className="relative h-20 w-24 overflow-hidden rounded-lg"><img src={p} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => setRemoved([...removed, p])} aria-label="Remove photo" className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"><X size={12} /></button></div>))}
              {previews.map((p) => <img key={p} src={p} alt="" className="h-20 w-24 rounded-lg object-cover ring-2 ring-brand-500" />)}
            </div>
            <input type="file" accept="image/*" multiple className="input" onChange={pickPhotos} disabled={keep.length >= 6} />
          </div>
          <Field label="Vehicle papers (admin only)"><input type="file" accept="image/*,.pdf" className="input" onChange={(e) => setDoc(e.target.files[0])} /></Field>
        </Group>

        <div className="mt-2 flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Submit for review"}</button></div>
      </form>
    </div>
  );
}