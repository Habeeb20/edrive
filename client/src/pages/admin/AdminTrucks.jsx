// client/src/pages/AdminTrucks.jsx : admin reviews truck listings before they go live
import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Err } from "../../components/ui.jsx";
import PartyCard from "../../components/PartyCard.jsx";
import { ZoomPhoto } from "../../components/PhotoViewer.jsx";
import { categoryLabel, naira } from "../../components/rentalUi.jsx";

export default function AdminTrucks() {
  const [trucks, setTrucks] = useState(null);
  const [note, setNote] = useState({});
  const [err, setErr] = useState("");

  const load = () => api("/trucks/admin/list").then((d) => setTrucks(d.trucks)).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, []);
  const decide = (t, status) => {
    if (status === "rejected" && !note[t._id]?.trim()) return setErr("Add a short reason so the owner can fix the listing");
    setErr("");
    api(`/trucks/admin/${t._id}`, { method: "PATCH", body: { status, adminNote: note[t._id] } }).then(load).catch((x) => setErr(x.message));
  };

  if (trucks && !trucks.length) return <p className="rounded-2xl bg-white p-8 text-center text-slate-500">No trucks waiting for review.</p>;
  return (
    <div className="space-y-5"><Err msg={err} />
      {trucks?.map((t) => (
        <article key={t._id} className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div><p className="text-lg font-extrabold">{t.title}</p><p className="text-sm text-slate-500">{categoryLabel(t.category)} · {[t.make, t.model, t.year].filter(Boolean).join(" ")} · plate {t.plateNumber} · {t.capacityTonnes || "?"} t</p>
              <p className="text-sm text-slate-500">{[t.location?.city, t.location?.state].filter(Boolean).join(", ")}</p></div>
            <p className="text-xl font-extrabold text-brand-700">{naira(t.pricePerDay)}/day</p>
          </div>
          <div className="mb-3 flex gap-2 overflow-x-auto">{t.photos.map((p) => <ZoomPhoto key={p} src={p} alt={t.title} className="h-24 w-32 shrink-0 rounded-lg" />)}</div>
          {t.registrationDoc ? <a href={t.registrationDoc} target="_blank" rel="noreferrer" className="text-sm font-bold text-brand-700">View vehicle papers</a> : <p className="text-sm text-amber-700">No vehicle papers uploaded.</p>}
          <div className="my-3"><PartyCard person={t.owner} role="owner" /></div>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn !py-2" onClick={() => decide(t, "active")}>Approve</button>
            <input className="input !w-64 !py-2" placeholder="Reason, if rejecting" value={note[t._id] || ""} onChange={(e) => setNote({ ...note, [t._id]: e.target.value })} />
            <button className="btn-ghost !border-red-200 !py-2 !text-red-600" onClick={() => decide(t, "rejected")}>Reject</button>
          </div>
        </article>
      ))}
    </div>
  );
}