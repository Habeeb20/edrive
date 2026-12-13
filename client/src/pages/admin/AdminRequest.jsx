import { useEffect, useState } from "react";
import { api } from "../../api";

export default function AdminRequests() {
  const [list, setList] = useState([]);
  const load = () => api("/drivers/admin/requests").then((d) => setList(d.drivers));
  useEffect(() => { load(); }, []);
  const decide = (id, status, approvedTypes = []) =>
    api(`/drivers/admin/requests/${id}`, { method: "PATCH", body: { status, approvedTypes, adminNote: status === "rejected" ? prompt("Reason for rejection?") || "" : "" } }).then(load);

  if (!list.length) return <p className="rounded-2xl bg-white p-8 text-center text-slate-500">No pending driver requests.</p>;
  return (
    <div className="space-y-4">
      {list.map((d) => (
        <div key={d._id} className="grid gap-4 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-[200px_1fr]">
          <img src={d.rideTypeRequest.vehiclePhoto} alt="Vehicle" className="h-40 w-full rounded-xl object-cover" />
          <div>
            <p className="font-bold">{d.firstName} {d.lastName} <span className="font-normal text-slate-500">· {d.phoneNumber}</span></p>
            <p className="text-sm text-slate-500">{d.carDetails?.make} {d.carDetails?.model} {d.carDetails?.color} · {d.carDetails?.plate}</p>
            <p className="mt-2 text-sm"><b>Wants:</b> {d.rideTypeRequest.types.join(", ")}</p>
            <p className="text-sm"><b>Reason:</b> {d.rideTypeRequest.reason}</p>
            <div className="mt-3 flex gap-2">
              <button className="btn !py-2" onClick={() => decide(d._id, "approved", d.rideTypeRequest.types)}>Approve</button>
              <button className="btn-ghost !py-2" onClick={() => decide(d._id, "rejected")}>Reject</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}