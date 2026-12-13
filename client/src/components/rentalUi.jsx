// client/src/components/rentalUi.jsx : shared helpers for the truck rental screens
export const CATEGORIES = [
  ["pickup", "Pickup"], ["mini-van", "Mini van"], ["box-truck", "Box truck"], ["flatbed", "Flatbed"],
  ["tipper", "Tipper / dump"], ["refrigerated", "Refrigerated"], ["tanker", "Tanker"], ["tow-truck", "Tow truck"],
  ["trailer", "Trailer"], ["cement-mixer", "Cement mixer"], ["crane", "Crane truck"], ["car-carrier", "Car carrier"], ["other", "Other"],
];
export const categoryLabel = (key) => CATEGORIES.find(([k]) => k === key)?.[1] || key;

export const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;

// Rental dates are whole days stored at UTC midnight, so always format them in UTC.
export const fmtDay = (d) => new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const fmtStamp = (d) => new Date(d).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const todayISO = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10); // today in Lagos
export const dayCount = (start, end) => Math.round((new Date(end) - new Date(start)) / 86400000) + 1;

const RENTAL = {
  requested: ["Awaiting owner", "bg-amber-50 text-amber-700"],
  approved: ["Approved", "bg-sky-50 text-sky-700"],
  active: ["On rent", "bg-brand-100 text-brand-700"],
  returned: ["Returned", "bg-violet-50 text-violet-700"],
  completed: ["Completed", "bg-brand-100 text-brand-700"],
  cancelled: ["Cancelled", "bg-red-50 text-red-700"],
  declined: ["Declined", "bg-red-50 text-red-700"],
};
const TRUCK = {
  pending: ["In review", "bg-amber-50 text-amber-700"],
  active: ["Live", "bg-brand-100 text-brand-700"],
  paused: ["Paused", "bg-slate-100 text-slate-600"],
  rejected: ["Not approved", "bg-red-50 text-red-700"],
};
const badge = (table) => ({ status }) => {
  const [label, style] = table[status] || [status, "bg-slate-100 text-slate-600"];
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${style}`}>{label}</span>;
};
export const RentalStatus = badge(RENTAL);
export const TruckStatus = badge(TRUCK);
export const RENTAL_STATUSES = Object.keys(RENTAL);
export const rentalLabel = (s) => RENTAL[s]?.[0] || s;