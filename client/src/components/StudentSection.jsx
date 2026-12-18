// client/src/components/StudentSection.jsx : shows the linked student card on the Profile page, with a way to unlink it.
// Add <StudentSection /> to Profile.jsx for clients.
import { useEffect, useState } from "react";
import { GraduationCap } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import StudentCard from "./StudentCard.jsx";
import { Err } from "./ui.jsx";

export default function StudentSection() {
  const { user } = useAuth();
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api("/student/me").then(setInfo).catch((x) => setErr(x.message));
  useEffect(() => { if (user.role === "client") load(); }, []);
  if (user.role !== "client") return null;

  const unlink = async () => {
    if (!window.confirm("Unlink this student card? You will need to verify a card again to get the student fare.")) return;
    setBusy(true);
    try { await api("/student/me", { method: "DELETE" }); await load(); } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <h3 className="mb-4 flex items-center gap-2 font-bold text-slate-900"><GraduationCap size={18} className="text-sky-600" />Student card</h3>
      <Err msg={err} />
      {!info && !err && <div className="h-24 animate-pulse rounded-xl bg-slate-100" />}
      {info && !info.linked && <p className="text-sm text-slate-500">No student card linked. Open <b>Student ride</b> in the Rides menu to verify yours and get {info.discountPct}% off.</p>}
      {info?.linked && (
        <div className="space-y-3">
          {!info.valid && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">This card cannot be used right now: {info.reason}</p>}
          <StudentCard student={info.student} />
          <button className="btn-ghost !border-red-200 !text-red-600" disabled={busy} onClick={unlink}>Unlink card</button>
        </div>
      )}
    </section>
  );
}