import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthShell, Field, Err } from "../components/ui.jsx";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";

const Sel = ({ opts, ...p }) => <select className="input" {...p}><option value="">Select</option>{opts.map((o) => <option key={o}>{o}</option>)}</select>;
const File = ({ onChange, accept = "image/*,.pdf" }) => <input type="file" accept={accept} onChange={(e) => onChange(e.target.files[0])} className="input file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:font-bold file:text-brand-700" />;

export default function Onboarding() {
  const { user, setUser } = useAuth(); const nav = useNavigate();
  const [f, setF] = useState({ gender: "", state: "", city: "", gearType: "", vehicleType: "", maritalStatus: "", driverRoles: ["ride-hauling"], interstate: "false", isACHAN: "false", carMake: "", carModel: "", carColor: "", plate: "" });
  const [files, setFiles] = useState({}); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const fl = (k) => (file) => setFiles({ ...files, [k]: file });
  const submit = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const fd = new FormData();
    const { state, city, carMake, carModel, carColor, plate, driverRoles, ...rest } = f;
    Object.entries(rest).forEach(([k, v]) => v !== "" && fd.append(k, v));
    fd.append("location", JSON.stringify({ state, city }));
    if (user.role === "driver") { fd.append("carDetails", JSON.stringify({ make: carMake, model: carModel, color: carColor, plate })); fd.append("driverRoles", JSON.stringify(driverRoles)); }
    if (user.role === "client") fd.append("emergencyContact", JSON.stringify({ name: f.ecName, phone: f.ecPhone }));
    Object.entries(files).forEach(([k, v]) => v && fd.append(k, v));
    try { const d = await api("/users/onboarding", { method: "PUT", form: fd }); setUser(d.user); nav("/dashboard?tab=overview"); } catch (x) { setErr(x.message); } setBusy(false);
  };
  return (<AuthShell title={`Almost there, ${user.firstName}`} sub={{ client: "Tell us a little about you.", driver: "Add your vehicle and documents so we can verify you.", agent: "Tell us about your agency." }[user.role]}>
    <form onSubmit={submit}><Err msg={err} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Gender"><Sel opts={["male", "female"]} required value={f.gender} onChange={on("gender")} /></Field>
        <Field label="State"><input required className="input" value={f.state} onChange={on("state")} /></Field></div>
      <Field label="City"><input required className="input" value={f.city} onChange={on("city")} /></Field>
      <Field label="Profile picture"><File onChange={fl("profilePicture")} accept="image/*" /></Field>

      {user.role === "client" && (<><Field label="Home address"><input className="input" onChange={on("homeAddress")} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Emergency contact name"><input className="input" onChange={on("ecName")} /></Field><Field label="Emergency phone"><input className="input" onChange={on("ecPhone")} /></Field></div></>)}

      {user.role === "driver" && (<>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Car make"><input required className="input" onChange={on("carMake")} /></Field><Field label="Car model"><input required className="input" onChange={on("carModel")} /></Field>
          <Field label="Colour"><input required className="input" onChange={on("carColor")} /></Field><Field label="Plate number"><input required className="input" onChange={on("plate")} /></Field>
          <Field label="Gear type"><Sel required opts={["manual", "automatic", "both"]} value={f.gearType} onChange={on("gearType")} /></Field>
          <Field label="Vehicle type"><Sel required opts={["car", "jeep", "mini-bus", "bus", "trailer", "any"]} value={f.vehicleType} onChange={on("vehicleType")} /></Field>
          <Field label="Marital status"><Sel required opts={["single", "married", "divorced", "widowed"]} value={f.maritalStatus} onChange={on("maritalStatus")} /></Field>
          <Field label="Years of experience"><input required className="input" onChange={on("YOE")} /></Field>
          <Field label="Current location"><input required className="input" onChange={on("currentLocation")} /></Field>
          <Field label="Languages spoken"><input required className="input" onChange={on("languageSpoken")} /></Field></div>
        <Field label="Driver roles"><div className="flex flex-wrap gap-2">{["ride-hauling", "airport", "chartered", "hired"].map((r) => (
          <button type="button" key={r} onClick={() => setF({ ...f, driverRoles: f.driverRoles.includes(r) ? f.driverRoles.filter((x) => x !== r) : [...f.driverRoles, r] })}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${f.driverRoles.includes(r) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200"}`}>{r}</button>))}</div></Field>
        <Field label="Interstate trips?"><Sel opts={["true", "false"]} value={f.interstate} onChange={on("interstate")} /></Field>
        <Field label="Driver's licence"><File onChange={fl("driverLicense")} /></Field>
        <Field label="ACHAN member?"><Sel opts={["true", "false"]} value={f.isACHAN} onChange={on("isACHAN")} /></Field>
        {f.isACHAN === "true" && <Field label="ACHAN document"><File onChange={fl("achanDocument")} /></Field>}</>)}

      {user.role === "agent" && (<><Field label="Company name"><input required className="input" onChange={on("companyName")} /></Field>
        <Field label="Region you cover"><input required className="input" onChange={on("agentRegion")} /></Field>
        <Field label="Government ID"><File onChange={fl("agentIdDocument")} /></Field></>)}
      <button className="btn w-full" disabled={busy}>{busy ? "Uploading..." : "Finish setup"}</button>
    </form></AuthShell>);
}
