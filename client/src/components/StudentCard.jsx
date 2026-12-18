// client/src/components/StudentCard.jsx : who the student is. Used when booking, on the driver's request, and in ride history.
// Works with the verified card (student/verify) and with the snapshot saved on a ride.
import { GraduationCap, School, ShieldCheck, TriangleAlert } from "lucide-react";
import { ZoomPhoto } from "./PhotoViewer.jsx";

const Info = ({ label, children }) => children ? <div className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="truncate font-semibold text-slate-800">{children}</dd></div> : null;

export default function StudentCard({ student: s, compact = false, tag }) {
  if (!s) return null;
  const until = s.expiresAt ? new Date(s.expiresAt).toLocaleDateString("en-NG", { month: "short", year: "numeric" }) : null;
  const card = s.cardNumberMasked || (s.cardLast4 ? `•••• •••• ${s.cardLast4}` : null);
  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-sky-700"><GraduationCap size={14} />Student card</span>{tag}
      </div>
      <div className="flex items-center gap-4">
        <ZoomPhoto src={s.photo} alt={s.fullName} caption={s.fullName}
          className={`${compact ? "h-14 w-14" : "h-20 w-20"} shrink-0 rounded-2xl bg-sky-100 text-xl font-extrabold text-sky-700 ring-2 ring-white`}>{s.fullName?.[0]}</ZoomPhoto>
        <div className="min-w-0">
          <p className="truncate text-lg font-extrabold text-slate-900">{s.fullName}</p>
          <p className="flex items-center gap-1.5 text-sm text-slate-600"><School size={14} className="shrink-0" /><span className="truncate">{s.institution}</span></p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-700"><ShieldCheck size={12} />Verified student</span>
            {s.phoneMatches === true && <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-semibold text-brand-700">Phone matches card</span>}
            {s.phoneMatches === false && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700"><TriangleAlert size={12} />Phone differs from card</span>}
          </div>
        </div>
      </div>
      {!compact && (
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          <Info label="Department">{s.department}</Info>
          <Info label="Level">{s.level && `${s.level} level`}</Info>
          <Info label="Matric number">{s.matricNumber}</Info>
          <Info label="Expected graduation">{s.graduationYear}</Info>
          <Info label="Student card">{card}</Info>
          <Info label="Card valid until">{until}</Info>
        </dl>
      )}
    </div>
  );
}