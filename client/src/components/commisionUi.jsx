// client/src/components/commissionUi.jsx : small helpers shared by the driver and admin commission screens
export const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;

const day = (d) => new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
export const weekLabel = (start, end) => `${day(start)} – ${day(new Date(end).getTime() - 1)}`;

const STYLES = {
  unpaid: "bg-red-50 text-red-700",
  review: "bg-amber-50 text-amber-700",
  paid: "bg-brand-100 text-brand-700",
  waived: "bg-slate-100 text-slate-600",
};
const LABELS = { unpaid: "Unpaid", review: "Awaiting review", paid: "Paid", waived: "Waived" };

export const StatusBadge = ({ status }) => (
  <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${STYLES[status]}`}>{LABELS[status]}</span>
);