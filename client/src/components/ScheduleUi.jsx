// client/src/components/scheduleUi.jsx : formatting, badges and the seat meter for scheduled rides
export const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;

const TZ = "Africa/Lagos";
const dayKey = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD in Lagos
export const fmtTime = (d) => new Date(d).toLocaleTimeString("en-NG", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
export const fmtWhen = (d) => {
  const key = dayKey(d);
  const label = key === dayKey(Date.now()) ? "Today" : key === dayKey(Date.now() + 86400000) ? "Tomorrow"
    : new Date(d).toLocaleDateString("en-NG", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
  return `${label}, ${fmtTime(d)}`;
};
/** Value for <input type="datetime-local"> in the browser's own time zone. */
export const inputValue = (date) => {
  const d = new Date(date), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const shortPlace = (s = "") => s.split(",").slice(0, 2).join(",").trim();

const SCHEDULE = {
  open: ["Open", "bg-brand-100 text-brand-700"],
  occupied: ["Occupied", "bg-violet-50 text-violet-700"],
  in_progress: ["On the road", "bg-sky-50 text-sky-700"],
  completed: ["Completed", "bg-slate-100 text-slate-600"],
  cancelled: ["Cancelled", "bg-rose-50 text-rose-600"],
};
const INTEREST = {
  pending: ["Waiting for reply", "bg-amber-50 text-amber-700"],
  accepted: ["Accepted", "bg-brand-100 text-brand-700"],
  declined: ["Declined", "bg-rose-50 text-rose-600"],
  withdrawn: ["Withdrawn", "bg-slate-100 text-slate-500"],
};
const badge = (table) => ({ status }) => {
  const [label, tone] = table[status] || [status, "bg-slate-100 text-slate-600"];
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{label}</span>;
};
export const ScheduleStatus = badge(SCHEDULE);
export const InterestStatus = badge(INTEREST);

/** One pill per seat: filled = taken. */
export function SeatMeter({ total, left }) {
  const taken = total - left;
  return (
    <div>
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < taken ? "bg-brand-600" : "bg-slate-200"}`} />)}
      </div>
      <p className="mt-1 text-xs font-semibold text-slate-500">{left === 0 ? "All seats taken" : `${left} of ${total} seat${total > 1 ? "s" : ""} left`}</p>
    </div>
  );
}