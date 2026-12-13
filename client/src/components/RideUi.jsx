// client/src/components/rideUi.jsx : small formatting helpers shared by the ride screens
export const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
export const fmtDate = (d) => new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
export const fmtTime = (d) => new Date(d).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });

const STATUS = {
  pending: ["Searching", "bg-amber-50 text-amber-700"],
  negotiating: ["Negotiating", "bg-amber-50 text-amber-700"],
  assigned: ["Driver assigned", "bg-sky-50 text-sky-700"],
  in_progress: ["In progress", "bg-brand-100 text-brand-700"],
  completed: ["Completed", "bg-brand-100 text-brand-700"],
  cancelled: ["Cancelled", "bg-red-50 text-red-700"],
};
export const RideStatus = ({ status }) => {
  const [label, style] = STATUS[status] || [status, "bg-slate-100 text-slate-600"];
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${style}`}>{label}</span>;
};

export const Stars = ({ value }) =>
  value ? <span aria-label={`${value} out of 5`} className="text-amber-400">{"★".repeat(value)}<span className="text-slate-300">{"★".repeat(5 - value)}</span></span> : <span className="text-slate-400">Not rated</span>;