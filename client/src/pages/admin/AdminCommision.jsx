// // client/src/pages/AdminCommission.jsx : admin sets the rate + bank details, reviews invoices, forces drivers offline
// import { useEffect, useState } from "react";
// import { Percent, Receipt } from "lucide-react";
// import { api } from "../../api.js";
// import { Card } from "../../components/shared.jsx";
// import { Err, Field } from "../../components/ui.jsx";
// import { naira, weekLabel, StatusBadge } from "../../components/commisionUi.jsx";

// const FILTERS = [["", "All"], ["unpaid", "Unpaid"], ["review", "Awaiting review"], ["paid", "Paid"]];

// function Settings() {
//   const [f, setF] = useState({ commissionRate: 10, bankName: "", accountNumber: "", accountName: "" });
//   const [msg, setMsg] = useState("");
//   const [err, setErr] = useState("");

//   useEffect(() => { api("/commission/settings").then(setF).catch((x) => setErr(x.message)); }, []);
//   const on = (k) => (e) => setF({ ...f, [k]: e.target.value });

//   const save = async (e) => {
//     e.preventDefault();
//     setMsg("");
//     setErr("");
//     try {
//       await api("/commission/settings", { method: "PUT", body: f });
//       setMsg("Settings saved");
//     } catch (x) {
//       setErr(x.message);
//     }
//   };

//   return (
//     <Card title="Commission settings" icon={Percent}>
//       <form onSubmit={save}>
//         <Err msg={err} />
//         {msg && <p className="mb-3 text-sm text-brand-700">{msg}</p>}

//         <Field label="Weekly commission (% of each driver's completed-ride earnings)">
//           <div className="flex flex-wrap items-center gap-2">
//             {[10, 20].map((r) => (
//               <button type="button" key={r} onClick={() => setF({ ...f, commissionRate: r })}
//                 className={`rounded-xl border-2 px-5 py-2 font-bold ${Number(f.commissionRate) === r ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-200"}`}>
//                 {r}%
//               </button>
//             ))}
//             <input type="number" min="0" max="100" className="input !w-28" value={f.commissionRate} onChange={on("commissionRate")} aria-label="Custom percentage" />
//           </div>
//         </Field>

//         <div className="grid gap-3 sm:grid-cols-3">
//           <Field label="Bank name"><input className="input" value={f.bankName} onChange={on("bankName")} /></Field>
//           <Field label="Account number"><input className="input" value={f.accountNumber} onChange={on("accountNumber")} /></Field>
//           <Field label="Account name"><input className="input" value={f.accountName} onChange={on("accountName")} /></Field>
//         </div>
//         <button className="btn">Save settings</button>
//       </form>
//     </Card>
//   );
// }

// export default function AdminCommission() {
//   const [invoices, setInvoices] = useState([]);
//   const [status, setStatus] = useState("");
//   const [err, setErr] = useState("");
//   const [target, setTarget] = useState(null); // driver being forced offline
//   const [reason, setReason] = useState("");

//   const load = () => api(`/commission/admin${status ? `?status=${status}` : ""}`).then((d) => setInvoices(d.invoices)).catch((x) => setErr(x.message));
//   useEffect(() => { load(); }, [status]);

//   const setInvoice = (id, s) => api(`/commission/admin/${id}`, { method: "PATCH", body: { status: s } }).then(load).catch((x) => setErr(x.message));
//   const setOffline = (id, forced, why = "") =>
//     api(`/commission/admin/drivers/${id}/offline`, { method: "PATCH", body: { forced, reason: why } })
//       .then(() => { setTarget(null); setReason(""); load(); })
//       .catch((x) => setErr(x.message));

//   return (
//     <div className="space-y-6">
//       <Settings />

//       <Card title="Driver invoices" icon={Receipt}>
//         <Err msg={err} />
//         <div className="mb-4 flex flex-wrap gap-2">
//           {FILTERS.map(([v, l]) => (
//             <button key={v} onClick={() => setStatus(v)}
//               className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${status === v ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200"}`}>
//               {l}
//             </button>
//           ))}
//         </div>

//         {!invoices.length ? (
//           <p className="text-sm text-slate-500">No invoices found.</p>
//         ) : (
//           <div className="overflow-x-auto">
//             <table className="w-full min-w-[760px] text-left text-sm">
//               <thead className="text-xs uppercase text-slate-400">
//                 <tr><th className="py-2">Driver</th><th>Week</th><th>Rides</th><th>Earned</th><th>Due</th><th>Status</th><th className="text-right">Actions</th></tr>
//               </thead>
//               <tbody>
//                 {invoices.map((i) => (
//                   <tr key={i._id} className="border-t border-slate-100 align-middle">
//                     <td className="py-3">
//                       <p className="font-semibold">{i.driver?.firstName} {i.driver?.lastName}</p>
//                       <p className="text-xs text-slate-500">{i.driver?.phoneNumber}</p>
//                       {i.driver?.forcedOffline && <span className="text-xs font-bold text-red-600">Forced offline</span>}
//                     </td>
//                     <td>{weekLabel(i.weekStart, i.weekEnd)}</td>
//                     <td>{i.rides}</td>
//                     <td>{naira(i.gross)}</td>
//                     <td className="font-bold">{naira(i.amountDue)} <span className="font-normal text-slate-400">({i.rate}%)</span></td>
//                     <td>
//                       <StatusBadge status={i.status} />
//                       {i.reference && <p className="mt-1 text-xs text-slate-500">Ref: {i.reference}</p>}
//                       {i.receipt && <a href={i.receipt} target="_blank" rel="noreferrer" className="text-xs font-bold text-brand-700">View receipt</a>}
//                     </td>
//                     <td className="space-x-2 text-right">
//                       {["unpaid", "review"].includes(i.status) && <button className="btn !px-3 !py-1.5" onClick={() => setInvoice(i._id, "paid")}>Mark paid</button>}
//                       {i.status === "unpaid" && <button className="btn-ghost !px-3 !py-1.5" onClick={() => setInvoice(i._id, "waived")}>Waive</button>}
//                       {i.driver?.forcedOffline ? (
//                         <button className="btn-ghost !px-3 !py-1.5" onClick={() => setOffline(i.driver._id, false)}>Allow online</button>
//                       ) : (
//                         <button className="btn-ghost !border-red-200 !px-3 !py-1.5 !text-red-600" onClick={() => setTarget(i.driver)}>Force offline</button>
//                       )}
//                     </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         )}
//       </Card>

//       {target && (
//         <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true">
//           <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
//             <h3 className="text-lg font-extrabold">Force {target.firstName} offline?</h3>
//             <p className="mb-3 text-sm text-slate-500">They stop receiving rides and cannot go online until you allow it.</p>
//             <input className="input" placeholder="Reason (shown to the driver)" value={reason} onChange={(e) => setReason(e.target.value)} />
//             <div className="mt-4 flex justify-end gap-2">
//               <button className="btn-ghost" onClick={() => setTarget(null)}>Cancel</button>
//               <button className="btn !bg-red-600" onClick={() => setOffline(target._id, true, reason)}>Set offline</button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// client/src/pages/AdminCommission.jsx : admin sets the rate + bank details, reviews invoices, forces drivers offline
import { useEffect, useState } from "react";
import { GraduationCap, Percent, Receipt } from "lucide-react";
import { api } from "../../api.js";
import { Card } from "../../components/shared.jsx"
import { naira, weekLabel, StatusBadge } from "../../components/commisionUi.jsx";
import { Err, Field } from "../../components/ui.jsx";


const FILTERS = [["", "All"], ["unpaid", "Unpaid"], ["review", "Awaiting review"], ["paid", "Paid"]];

function Settings() {
  const [f, setF] = useState({ commissionRate: 10, studentDiscountPct: 10, studentCommissionRate: null, studentRequirePhoneMatch: false, bankName: "", accountNumber: "", accountName: "" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => { api("/commission/settings").then(setF).catch((x) => setErr(x.message)); }, []);
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await api("/commission/settings", { method: "PUT", body: f });
      setMsg("Settings saved");
    } catch (x) {
      setErr(x.message);
    }
  };

  return (
    <Card title="Commission settings" icon={Percent}>
      <form onSubmit={save}>
        <Err msg={err} />
        {msg && <p className="mb-3 text-sm text-brand-700">{msg}</p>}

        <Field label="Weekly commission (% of each driver's completed-ride earnings)">
          <div className="flex flex-wrap items-center gap-2">
            {[10, 20].map((r) => (
              <button type="button" key={r} onClick={() => setF({ ...f, commissionRate: r })}
                className={`rounded-xl border-2 px-5 py-2 font-bold ${Number(f.commissionRate) === r ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-200"}`}>
                {r}%
              </button>
            ))}
            <input type="number" min="0" max="100" className="input !w-28" value={f.commissionRate} onChange={on("commissionRate")} aria-label="Custom percentage" />
          </div>
        </Field>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Bank name"><input className="input" value={f.bankName} onChange={on("bankName")} /></Field>
          <Field label="Account number"><input className="input" value={f.accountNumber} onChange={on("accountNumber")} /></Field>
          <Field label="Account name"><input className="input" value={f.accountName} onChange={on("accountName")} /></Field>
        </div>
        <div className="mb-4 mt-2 rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
          <p className="mb-3 flex items-center gap-2 font-extrabold text-sky-800"><GraduationCap size={18} />Student rides</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Student discount (% off the distance fare)">
              <div className="flex flex-wrap items-center gap-2">
                {[10, 12, 15].map((r) => (
                  <button type="button" key={r} onClick={() => setF({ ...f, studentDiscountPct: r })}
                    className={`rounded-xl border-2 px-4 py-2 font-bold ${Number(f.studentDiscountPct) === r ? "border-sky-600 bg-white text-sky-700" : "border-slate-200 bg-white"}`}>{r}%</button>
                ))}
                <input type="number" min="0" max="50" className="input !w-24" value={f.studentDiscountPct} onChange={on("studentDiscountPct")} aria-label="Custom student discount" />
              </div>
            </Field>
            <Field label={`Driver commission on student rides (max ${f.commissionRate}%)`}>
              <input type="number" min="0" max={f.commissionRate} className="input" placeholder={`Same as normal (${f.commissionRate}%)`} value={f.studentCommissionRate ?? ""}
                onChange={(e) => setF({ ...f, studentCommissionRate: e.target.value === "" ? null : e.target.value })} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!f.studentRequirePhoneMatch} onChange={(e) => setF({ ...f, studentRequirePhoneMatch: e.target.checked })} />Only accept a student card whose phone number matches the rider's phone</label>
          <p className="mt-2 text-xs text-slate-500">Example: a ₦500 ride costs a student ₦{500 - Math.round((500 * Number(f.studentDiscountPct || 0)) / 100 / 10) * 10}. Leave the commission empty to charge drivers the normal rate; it can never be higher.</p>
        </div>
        <button className="btn">Save settings</button>
      </form>
    </Card>
  );
}

export default function AdminCommission() {
  const [invoices, setInvoices] = useState([]);
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");
  const [target, setTarget] = useState(null); // driver being forced offline
  const [reason, setReason] = useState("");

  const load = () => api(`/commission/admin${status ? `?status=${status}` : ""}`).then((d) => setInvoices(d.invoices)).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, [status]);

  const setInvoice = (id, s) => api(`/commission/admin/${id}`, { method: "PATCH", body: { status: s } }).then(load).catch((x) => setErr(x.message));
  const setOffline = (id, forced, why = "") =>
    api(`/commission/admin/drivers/${id}/offline`, { method: "PATCH", body: { forced, reason: why } })
      .then(() => { setTarget(null); setReason(""); load(); })
      .catch((x) => setErr(x.message));

  return (
    <div className="space-y-6">
      <Settings />

      <Card title="Driver invoices" icon={Receipt}>
        <Err msg={err} />
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map(([v, l]) => (
            <button key={v} onClick={() => setStatus(v)}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${status === v ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200"}`}>
              {l}
            </button>
          ))}
        </div>

        {!invoices.length ? (
          <p className="text-sm text-slate-500">No invoices found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-400">
                <tr><th className="py-2">Driver</th><th>Week</th><th>Rides</th><th>Earned</th><th>Due</th><th>Status</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {invoices.map((i) => (
                  <tr key={i._id} className="border-t border-slate-100 align-middle">
                    <td className="py-3">
                      <p className="font-semibold">{i.driver?.firstName} {i.driver?.lastName}</p>
                      <p className="text-xs text-slate-500">{i.driver?.phoneNumber}</p>
                      {i.driver?.forcedOffline && <span className="text-xs font-bold text-red-600">Forced offline</span>}
                    </td>
                    <td>{weekLabel(i.weekStart, i.weekEnd)}</td>
                    <td>{i.rides}</td>
                    <td>{naira(i.gross)}</td>
                    <td className="font-bold">{naira(i.amountDue)} <span className="font-normal text-slate-400">({i.rate}%)</span></td>
                    <td>
                      <StatusBadge status={i.status} />
                      {i.reference && <p className="mt-1 text-xs text-slate-500">Ref: {i.reference}</p>}
                      {i.receipt && <a href={i.receipt} target="_blank" rel="noreferrer" className="text-xs font-bold text-brand-700">View receipt</a>}
                    </td>
                    <td className="space-x-2 text-right">
                      {["unpaid", "review"].includes(i.status) && <button className="btn !px-3 !py-1.5" onClick={() => setInvoice(i._id, "paid")}>Mark paid</button>}
                      {i.status === "unpaid" && <button className="btn-ghost !px-3 !py-1.5" onClick={() => setInvoice(i._id, "waived")}>Waive</button>}
                      {i.driver?.forcedOffline ? (
                        <button className="btn-ghost !px-3 !py-1.5" onClick={() => setOffline(i.driver._id, false)}>Allow online</button>
                      ) : (
                        <button className="btn-ghost !border-red-200 !px-3 !py-1.5 !text-red-600" onClick={() => setTarget(i.driver)}>Force offline</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {target && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-extrabold">Force {target.firstName} offline?</h3>
            <p className="mb-3 text-sm text-slate-500">They stop receiving rides and cannot go online until you allow it.</p>
            <input className="input" placeholder="Reason (shown to the driver)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setTarget(null)}>Cancel</button>
              <button className="btn !bg-red-600" onClick={() => setOffline(target._id, true, reason)}>Set offline</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}