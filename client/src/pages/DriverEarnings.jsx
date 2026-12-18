// // client/src/pages/DriverEarnings.jsx : the driver's weekly commission ("Weekly dues")
// import { useEffect, useState } from "react";
// import { Banknote, Copy, Receipt, ShieldAlert } from "lucide-react";
// import { api } from "../api.js";
// import { Card } from "../components/shared.jsx";
// import { Err, Field } from "../components/ui.jsx";
// import { naira, weekLabel, StatusBadge } from "../components/commisionUi.jsx";

// const Stat = ({ label, value, tone = "text-slate-900" }) => (
//   <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
//     <p className="text-sm text-slate-500">{label}</p>
//     <p className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</p>
//   </div>
// );

// function PayForm({ invoice, onDone }) {
//   const [reference, setReference] = useState("");
//   const [receipt, setReceipt] = useState(null);
//   const [err, setErr] = useState("");
//   const [busy, setBusy] = useState(false);

//   const submit = async (e) => {
//     e.preventDefault();
//     setBusy(true);
//     setErr("");
//     const fd = new FormData();
//     fd.append("reference", reference);
//     if (receipt) fd.append("receipt", receipt);
//     try {
//       await api(`/commission/${invoice._id}/pay`, { method: "POST", form: fd });
//       onDone();
//     } catch (x) {
//       setErr(x.message);
//     }
//     setBusy(false);
//   };

//   return (
//     <form onSubmit={submit} className="mt-3 rounded-xl bg-brand-50 p-4">
//       <Err msg={err} />
//       <div className="grid gap-3 sm:grid-cols-2">
//         <Field label="Transfer reference">
//           <input required className="input" value={reference} onChange={(e) => setReference(e.target.value)} />
//         </Field>
//         <Field label="Receipt (optional)">
//           <input type="file" accept="image/*,.pdf" className="input" onChange={(e) => setReceipt(e.target.files[0])} />
//         </Field>
//       </div>
//       <button className="btn" disabled={busy}>
//         {busy ? "Submitting…" : `I have paid ${naira(invoice.amountDue)}`}
//       </button>
//     </form>
//   );
// }

// export default function DriverEarnings() {
//   const [data, setData] = useState(null);
//   const [err, setErr] = useState("");
//   const [open, setOpen] = useState(null);
//   const [copied, setCopied] = useState(false);

//   const load = () => api("/commission/me").then(setData).catch((x) => setErr(x.message));
//   useEffect(() => { load(); }, []);

//   if (!data) return <Err msg={err} />;
//   const { current, invoices, bank, rate, outstanding } = data;
//   const closed = invoices.filter((i) => new Date(i.weekEnd) <= new Date());
//   const hasBank = bank.accountNumber;

//   return (
//     <div className="space-y-6">
//       {data.forcedOffline && (
//         <div className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
//           <ShieldAlert className="shrink-0" />
//           <div>
//             <p className="font-bold">You have been set offline by admin</p>
//             <p className="text-sm">{data.offlineReason || "Outstanding weekly commission."} Clear your balance below and contact support to be reactivated.</p>
//           </div>
//         </div>
//       )}

//       <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
//         <Stat label="Rides this week" value={current.rides} />
//         <Stat label="Earned this week" value={naira(current.gross)} />
//         <Stat label={`Commission (${rate}%) accruing`} value={naira(current.amountDue)} tone="text-brand-700" />
//         <Stat label="Overdue balance" value={naira(outstanding)} tone={outstanding ? "text-red-600" : "text-slate-900"} />
//       </div>

//       <Card title="Where to pay" icon={Banknote}>
//         {hasBank ? (
//           <div className="flex flex-wrap items-center justify-between gap-3">
//             <div>
//               <p className="font-bold">{bank.accountName}</p>
//               <p className="text-sm text-slate-500">{bank.bankName} · {bank.accountNumber}</p>
//             </div>
//             <button className="btn-ghost !py-2" onClick={() => { navigator.clipboard.writeText(bank.accountNumber); setCopied(true); }}>
//               <Copy size={16} /> {copied ? "Copied" : "Copy account number"}
//             </button>
//           </div>
//         ) : (
//           <p className="text-sm text-slate-500">The admin has not added bank details yet.</p>
//         )}
//       </Card>

//       <Card title="Weekly invoices" icon={Receipt}>
//         <Err msg={err} />
//         {!closed.length && <p className="text-sm text-slate-500">No closed weeks yet. Your first invoice appears after your first full week of rides.</p>}
//         <ul className="divide-y divide-slate-100">
//           {closed.map((i) => (
//             <li key={i._id} className="py-4">
//               <div className="flex flex-wrap items-center justify-between gap-3">
//                 <div>
//                   <p className="font-bold">{weekLabel(i.weekStart, i.weekEnd)}</p>
//                   <p className="text-sm text-slate-500">{i.rides} rides · {naira(i.gross)} earned · {i.rate}% commission</p>
//                 </div>
//                 <div className="flex items-center gap-3">
//                   <p className="text-lg font-extrabold">{naira(i.amountDue)}</p>
//                   <StatusBadge status={i.status} />
//                   {i.status === "unpaid" && (
//                     <button className="btn !py-2" onClick={() => setOpen(open === i._id ? null : i._id)}>Pay</button>
//                   )}
//                 </div>
//               </div>
//               {open === i._id && <PayForm invoice={i} onDone={() => { setOpen(null); load(); }} />}
//             </li>
//           ))}
//         </ul>
//       </Card>
//     </div>
//   );
// }




// client/src/pages/DriverEarnings.jsx : the driver's weekly commission ("Weekly dues")
import { useEffect, useState } from "react";
import { Banknote, Copy, Receipt, ShieldAlert } from "lucide-react";

import { api } from "../api.js";
import { Card } from "../components/shared.jsx";
import { Err, Field } from "../components/ui.jsx";
import { naira, weekLabel, StatusBadge } from "../components/commisionUi.jsx";


const Stat = ({ label, value, tone = "text-slate-900" }) => (
  <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
    <p className="text-sm text-slate-500">{label}</p>
    <p className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</p>
  </div>
);

function PayForm({ invoice, onDone }) {
  const [reference, setReference] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const fd = new FormData();
    fd.append("reference", reference);
    if (receipt) fd.append("receipt", receipt);
    try {
      await api(`/commission/${invoice._id}/pay`, { method: "POST", form: fd });
      onDone();
    } catch (x) {
      setErr(x.message);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mt-3 rounded-xl bg-brand-50 p-4">
      <Err msg={err} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Transfer reference">
          <input required className="input" value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <Field label="Receipt (optional)">
          <input type="file" accept="image/*,.pdf" className="input" onChange={(e) => setReceipt(e.target.files[0])} />
        </Field>
      </div>
      <button className="btn" disabled={busy}>
        {busy ? "Submitting…" : `I have paid ${naira(invoice.amountDue)}`}
      </button>
    </form>
  );
}

export default function DriverEarnings() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const [copied, setCopied] = useState(false);

  const load = () => api("/commission/me").then(setData).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, []);

  if (!data) return <Err msg={err} />;
  const { current, invoices, bank, rate, outstanding } = data;
  const closed = invoices.filter((i) => new Date(i.weekEnd) <= new Date());
  const hasBank = bank.accountNumber;

  return (
    <div className="space-y-6">
      {data.forcedOffline && (
        <div className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
          <ShieldAlert className="shrink-0" />
          <div>
            <p className="font-bold">You have been set offline by admin</p>
            <p className="text-sm">{data.offlineReason || "Outstanding weekly commission."} Clear your balance below and contact support to be reactivated.</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Rides this week" value={current.rides} />
        <Stat label="Earned this week" value={naira(current.gross)} />
        <Stat label={`Commission (${rate}%) accruing`} value={naira(current.amountDue)} tone="text-brand-700" />
        <Stat label="Overdue balance" value={naira(outstanding)} tone={outstanding ? "text-red-600" : "text-slate-900"} />
      </div>

      <Card title="Where to pay" icon={Banknote}>
        {hasBank ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{bank.accountName}</p>
              <p className="text-sm text-slate-500">{bank.bankName} · {bank.accountNumber}</p>
            </div>
            <button className="btn-ghost !py-2" onClick={() => { navigator.clipboard.writeText(bank.accountNumber); setCopied(true); }}>
              <Copy size={16} /> {copied ? "Copied" : "Copy account number"}
            </button>
          </div>
        ) : (
          <p className="text-sm text-slate-500">The admin has not added bank details yet.</p>
        )}
      </Card>

      <Card title="Weekly invoices" icon={Receipt}>
        <Err msg={err} />
        {!closed.length && <p className="text-sm text-slate-500">No closed weeks yet. Your first invoice appears after your first full week of rides.</p>}
        <ul className="divide-y divide-slate-100">
          {closed.map((i) => (
            <li key={i._id} className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold">{weekLabel(i.weekStart, i.weekEnd)}</p>
                  <p className="text-sm text-slate-500">{i.rides} rides · {naira(i.gross)} earned · {i.rate}% commission{i.studentRides > 0 && ` · includes ${i.studentRides} student ride${i.studentRides > 1 ? "s" : ""} (${naira(i.studentGross)}) at ${i.studentRate}%`}</p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-lg font-extrabold">{naira(i.amountDue)}</p>
                  <StatusBadge status={i.status} />
                  {i.status === "unpaid" && (
                    <button className="btn !py-2" onClick={() => setOpen(open === i._id ? null : i._id)}>Pay</button>
                  )}
                </div>
              </div>
              {open === i._id && <PayForm invoice={i} onDone={() => { setOpen(null); load(); }} />}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}