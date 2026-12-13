// client/src/components/ProfileForm.jsx : edit every detail except email. Always prefilled from the saved user.
import { useEffect, useState } from "react";
import { UserPen } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import { Card } from "./shared.jsx";
import { Err, Field } from "./ui.jsx";

const ROLE_TYPES = ["ride-hauling", "airport", "chartered", "hired"];

/** Builds the form state from the saved user, so saved data is always what you see. */
const toForm = (u) => ({
  firstName: u.firstName ?? "",
  lastName: u.lastName ?? "",
  phoneNumber: u.phoneNumber ?? "",
  gender: u.gender ?? "",
  state: u.location?.state ?? "",
  city: u.location?.city ?? "",
  // client
  homeAddress: u.homeAddress ?? "",
  ecName: u.emergencyContact?.name ?? "",
  ecPhone: u.emergencyContact?.phone ?? "",
  // driver
  make: u.carDetails?.make ?? "",
  model: u.carDetails?.model ?? "",
  color: u.carDetails?.color ?? "",
  plate: u.carDetails?.plate ?? "",
  maritalStatus: u.maritalStatus ?? "",
  YOE: u.YOE ?? "",
  currentLocation: u.currentLocation ?? "",
  languageSpoken: u.languageSpoken ?? "",
  gearType: u.gearType ?? "",
  vehicleType: u.vehicleType ?? "",
  driverRoles: u.driverRoles ?? [],
  interstate: String(!!u.interstate),
  isACHAN: String(!!u.isACHAN),
  airportBase: (u.airportBase ?? []).join(", "),
  // agent
  companyName: u.companyName ?? "",
  agentRegion: u.agentRegion ?? "",
});

const Select = ({ options, ...props }) => (
  <select className="input" {...props}>
    <option value="">Select</option>
    {options.map((o) => <option key={o}>{o}</option>)}
  </select>
);

const Section = ({ title, children }) => (
  <fieldset className="mb-2">
    <legend className="mb-3 mt-2 text-xs font-bold uppercase tracking-wide text-brand-700">{title}</legend>
    <div className="grid gap-x-4 sm:grid-cols-2">{children}</div>
  </fieldset>
);

/** Shows the current document (if any) and lets the user replace it. */
const DocField = ({ label, url, onFile }) => (
  <Field label={label}>
    <input type="file" accept="image/*,.pdf" className="input" onChange={(e) => onFile(e.target.files[0])} />
    <span className="mt-1 block text-xs text-slate-500">
      {url ? <a href={url} target="_blank" rel="noreferrer" className="font-bold text-brand-700">View current file</a> : "Nothing uploaded yet"}
    </span>
  </Field>
);

export default function ProfileForm() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState(() => toForm(user));
  const [files, setFiles] = useState({});
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // Re-sync whenever the saved user changes (after saving, or when the profile is refreshed)
  useEffect(() => { setF(toForm(user)); }, [user.updatedAt]);

  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const file = (k) => (v) => setFiles({ ...files, [k]: v });
  const toggleRole = (r) => setF({ ...f, driverRoles: f.driverRoles.includes(r) ? f.driverRoles.filter((x) => x !== r) : [...f.driverRoles, r] });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(""); setMsg("");

    const fd = new FormData();
    const put = (k, v) => fd.append(k, typeof v === "string" ? v : JSON.stringify(v));

    put("firstName", f.firstName); put("lastName", f.lastName); put("phoneNumber", f.phoneNumber);
    if (f.gender) put("gender", f.gender);
    put("location", { state: f.state, city: f.city });

    if (user.role === "client") {
      put("homeAddress", f.homeAddress);
      put("emergencyContact", { name: f.ecName, phone: f.ecPhone });
    }
    if (user.role === "driver") {
      put("carDetails", { make: f.make, model: f.model, color: f.color, plate: f.plate });
      ["maritalStatus", "YOE", "currentLocation", "languageSpoken", "gearType", "vehicleType", "interstate", "isACHAN"].forEach((k) => f[k] !== "" && put(k, f[k]));
      put("driverRoles", f.driverRoles);
      put("airportBase", f.airportBase.split(",").map((x) => x.trim()).filter(Boolean));
    }
    if (user.role === "agent") {
      put("companyName", f.companyName);
      put("agentRegion", f.agentRegion);
    }
    Object.entries(files).forEach(([k, v]) => v && fd.append(k, v));

    try {
      const res = await api("/users/me", { method: "PATCH", form: fd });
      setUser(res.user);
      setFiles({});
      setMsg("Your details were updated.");
    } catch (x) {
      setErr(x.message);
    }
    setBusy(false);
  };

  return (
    <Card title="Your details" icon={UserPen}>
      <form onSubmit={submit}>
        <Err msg={err} />
        {msg && <p role="status" className="mb-4 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">{msg}</p>}

        <Section title="Account">
          <Field label="First name"><input required className="input" value={f.firstName} onChange={on("firstName")} /></Field>
          <Field label="Last name"><input required className="input" value={f.lastName} onChange={on("lastName")} /></Field>
          <Field label="Email (cannot be changed)"><input disabled className="input bg-slate-50 text-slate-500" value={user.email} /></Field>
          <Field label="Phone number"><input required inputMode="numeric" pattern="\d{11}" title="11 digits" className="input" value={f.phoneNumber} onChange={on("phoneNumber")} /></Field>
          <Field label="Gender"><Select options={["male", "female"]} value={f.gender} onChange={on("gender")} /></Field>
          <Field label="State"><input className="input" value={f.state} onChange={on("state")} /></Field>
          <Field label="City"><input className="input" value={f.city} onChange={on("city")} /></Field>
        </Section>

        {user.role === "client" && (
          <Section title="Rider details">
            <Field label="Home address"><input className="input" value={f.homeAddress} onChange={on("homeAddress")} /></Field>
            <span />
            <Field label="Emergency contact name"><input className="input" value={f.ecName} onChange={on("ecName")} /></Field>
            <Field label="Emergency contact phone"><input className="input" value={f.ecPhone} onChange={on("ecPhone")} /></Field>
          </Section>
        )}

        {user.role === "driver" && (
          <>
            <Section title="Vehicle">
              <Field label="Car make"><input className="input" value={f.make} onChange={on("make")} /></Field>
              <Field label="Car model"><input className="input" value={f.model} onChange={on("model")} /></Field>
              <Field label="Colour"><input className="input" value={f.color} onChange={on("color")} /></Field>
              <Field label="Plate number"><input className="input" value={f.plate} onChange={on("plate")} /></Field>
              <Field label="Gear type"><Select options={["manual", "automatic", "both"]} value={f.gearType} onChange={on("gearType")} /></Field>
              <Field label="Vehicle type"><Select options={["car", "jeep", "mini-bus", "bus", "trailer", "any"]} value={f.vehicleType} onChange={on("vehicleType")} /></Field>
            </Section>

            <Section title="Driver profile">
              <Field label="Marital status"><Select options={["single", "married", "divorced", "widowed"]} value={f.maritalStatus} onChange={on("maritalStatus")} /></Field>
              <Field label="Years of experience"><input className="input" value={f.YOE} onChange={on("YOE")} /></Field>
              <Field label="Current location"><input className="input" value={f.currentLocation} onChange={on("currentLocation")} /></Field>
              <Field label="Languages spoken"><input className="input" value={f.languageSpoken} onChange={on("languageSpoken")} /></Field>
              <Field label="Interstate trips"><Select options={["true", "false"]} value={f.interstate} onChange={on("interstate")} /></Field>
              <Field label="Airport bases (comma separated)"><input className="input" value={f.airportBase} onChange={on("airportBase")} /></Field>
              <div className="sm:col-span-2">
                <Field label="Driver roles">
                  <div className="flex flex-wrap gap-2">
                    {ROLE_TYPES.map((r) => (
                      <button type="button" key={r} onClick={() => toggleRole(r)}
                        className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${f.driverRoles.includes(r) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200"}`}>
                        {r}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
            </Section>

            <Section title="Documents">
              <DocField label="Driver's licence" url={user.driverLicense} onFile={file("driverLicense")} />
              <Field label="ACHAN member"><Select options={["true", "false"]} value={f.isACHAN} onChange={on("isACHAN")} /></Field>
              {f.isACHAN === "true" && <DocField label="ACHAN document" url={user.achanDocument} onFile={file("achanDocument")} />}
            </Section>
          </>
        )}

        {user.role === "agent" && (
          <Section title="Agency">
            <Field label="Company name"><input className="input" value={f.companyName} onChange={on("companyName")} /></Field>
            <Field label="Region you cover"><input className="input" value={f.agentRegion} onChange={on("agentRegion")} /></Field>
            <DocField label="Government ID" url={user.agentIdDocument} onFile={file("agentIdDocument")} />
          </Section>
        )}

        <button className="btn mt-2" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
      </form>
    </Card>
  );
}