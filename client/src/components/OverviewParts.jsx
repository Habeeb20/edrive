// client/src/components/overviewParts.jsx : stat cards, chart cards and charts used by the Overview dashboards
import { useId } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Car, Plane, Truck, Warehouse } from "lucide-react";

/* --------------------------------- tokens ---------------------------------- */
export const C = { green: "#1a9d5f", lime: "#3ccf85", sky: "#0ea5e9", amber: "#f59e0b", violet: "#8b5cf6", rose: "#f43f5e", slate: "#94a3b8" };
const PALETTE = [C.green, C.sky, C.amber, C.violet, C.rose, C.lime, C.slate];
const STATUS_COLORS = {
  completed: C.green, accepted: C.green, paid: C.green, approved: C.sky, active: C.sky, assigned: C.sky, in_progress: C.sky,
  pending: C.amber, negotiating: C.amber, requested: C.amber, negotiated: C.amber, returned: C.violet,
  cancelled: C.rose, declined: C.rose, rejected: C.rose,
};

const compact = new Intl.NumberFormat("en-NG", { notation: "compact", maximumFractionDigits: 1 });
export const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
export const money = (n) => `₦${compact.format(Number(n || 0))}`;
export const num = (n) => compact.format(Number(n || 0));
export const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "UTC" });
export const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] || 0), 0);
export const timeAgo = (d) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(d)) / 1000));
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
};
const hasData = (rows, keys) => rows.some((r) => keys.some((k) => r[k] > 0));
const AXIS = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: "#94a3b8" } };

/* ------------------------------- stat card --------------------------------- */
const TONES = {
  green: ["bg-brand-100 text-brand-700", C.green],
  sky: ["bg-sky-50 text-sky-600", C.sky],
  amber: ["bg-amber-50 text-amber-600", C.amber],
  violet: ["bg-violet-50 text-violet-600", C.violet],
  rose: ["bg-rose-50 text-rose-600", C.rose],
};

export function StatCard({ icon: Icon, label, value, sub, tone = "green", spark, sparkKey }) {
  const uid = useId().replace(/:/g, "");
  const [chip, stroke] = TONES[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-500">{label}</p>
          <p className="mt-1 truncate text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">{value}</p>
          {sub && <p className="mt-1 truncate text-xs text-slate-500">{sub}</p>}
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${chip}`}><Icon size={20} /></span>
      </div>
      {spark && hasData(spark, [sparkKey]) && (
        <div className="-mx-5 -mb-5 mt-3 h-12" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
              <defs><linearGradient id={uid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={stroke} stopOpacity={0.3} /><stop offset="100%" stopColor={stroke} stopOpacity={0} /></linearGradient></defs>
              <Area type="monotone" dataKey={sparkKey} stroke={stroke} strokeWidth={2} fill={`url(#${uid})`} dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export const ChartCard = ({ title, subtitle, right, className = "", children }) => (
  <section className={`rounded-2xl border border-slate-100 bg-white p-5 shadow-sm ${className}`}>
    <div className="mb-4 flex items-start justify-between gap-3">
      <div><h3 className="font-extrabold text-slate-900">{title}</h3>{subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}</div>
      {right}
    </div>
    {children}
  </section>
);

export const Empty = ({ text = "No activity in this period yet.", height = 220 }) => (
  <div style={{ height }} className="grid place-items-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center text-sm text-slate-400">{text}</div>
);

/* -------------------------------- tooltips --------------------------------- */
const Tip = ({ active, payload, label, fmt = {} }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-100 bg-white px-3 py-2 text-xs shadow-lg">
      {label !== undefined && <p className="mb-1 font-bold text-slate-700">{/^\d{4}-\d{2}/.test(label) ? day(label) : label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-slate-600">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
          {p.name}: <b className="text-slate-900">{(fmt[p.dataKey] || ((v) => Number(v).toLocaleString()))(p.value)}</b>
        </p>
      ))}
    </div>
  );
};
const fmtFor = (series) => Object.fromEntries(series.map((s) => [s.key, s.money ? naira : (v) => Number(v).toLocaleString()]));
const Legend = ({ series }) => (
  <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
    {series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.label}</span>)}
  </div>
);

/* --------------------------------- charts ---------------------------------- */
/** Smooth area chart. series: [{ key, label, color, money?, stack? }] */
export function TrendChart({ data, series, height = 260 }) {
  const uid = useId().replace(/:/g, "");
  if (!hasData(data, series.map((s) => s.key))) return <Empty height={height} />;
  return (
    <>
      <Legend series={series} />
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <defs>{series.map((s) => <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={s.color} stopOpacity={0.35} /><stop offset="95%" stopColor={s.color} stopOpacity={0.02} /></linearGradient>)}</defs>
            <CartesianGrid stroke="#eef2f1" vertical={false} />
            <XAxis dataKey="date" tickFormatter={day} minTickGap={28} {...AXIS} />
            <YAxis tickFormatter={series[0].money ? money : num} width={52} allowDecimals={false} {...AXIS} />
            <Tooltip content={<Tip fmt={fmtFor(series)} />} cursor={{ stroke: "#cbd5e1", strokeDasharray: "4 4" }} />
            {series.map((s) => <Area key={s.key} type="monotone" name={s.label} dataKey={s.key} stroke={s.color} strokeWidth={2.5} fill={`url(#${uid}-${s.key})`} stackId={s.stack} dot={false} activeDot={{ r: 4 }} />)}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

/** Bars (money, left axis) with a line (count, right axis) over them. */
export function ComboChart({ data, bar, line, height = 260 }) {
  if (!hasData(data, [bar.key, line.key])) return <Empty height={height} />;
  const series = [bar, line];
  return (
    <>
      <Legend series={series} />
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 0, left: -8, bottom: 0 }}>
            <CartesianGrid stroke="#eef2f1" vertical={false} />
            <XAxis dataKey="date" tickFormatter={day} minTickGap={28} {...AXIS} />
            <YAxis yAxisId="l" tickFormatter={bar.money ? money : num} width={52} {...AXIS} />
            <YAxis yAxisId="r" orientation="right" allowDecimals={false} width={32} {...AXIS} />
            <Tooltip content={<Tip fmt={fmtFor(series)} />} cursor={{ fill: "#f1f5f4" }} />
            <Bar yAxisId="l" dataKey={bar.key} name={bar.label} fill={bar.color} radius={[6, 6, 0, 0]} maxBarSize={26} />
            <Line yAxisId="r" type="monotone" dataKey={line.key} name={line.label} stroke={line.color} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

/** Vertical bars, optionally stacked. series: [{ key, label, color }] */
export function ColumnChart({ data, xKey = "date", series, stacked = false, height = 240 }) {
  if (!hasData(data, series.map((s) => s.key))) return <Empty height={height} />;
  return (
    <>
      {series.length > 1 && <Legend series={series} />}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="#eef2f1" vertical={false} />
            <XAxis dataKey={xKey} tickFormatter={xKey === "date" ? day : undefined} minTickGap={28} {...AXIS} />
            <YAxis allowDecimals={false} width={44} {...AXIS} />
            <Tooltip content={<Tip fmt={fmtFor(series)} />} cursor={{ fill: "#f1f5f4" }} />
            {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} stackId={stacked ? "a" : undefined} radius={stacked && i < series.length - 1 ? 0 : [6, 6, 0, 0]} maxBarSize={28} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

/** Donut with the total in the middle and a legend underneath. */
export function Donut({ data, center, format = (v) => v.toLocaleString(), height = 190 }) {
  const rows = data.filter((d) => d.value > 0), total = rows.reduce((a, d) => a + d.value, 0);
  if (!total) return <Empty height={height + 70} />;
  const color = (d, i) => STATUS_COLORS[d.name] || PALETTE[i % PALETTE.length];
  return (
    <div>
      <div className="relative" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={rows.length > 1 ? 3 : 0} stroke="none" cornerRadius={6}>
              {rows.map((d, i) => <Cell key={d.name} fill={color(d, i)} />)}
            </Pie>
            <Tooltip content={<Tip fmt={{ value: format }} />} />
          </PieChart>
        </ResponsiveContainer>
        {center && <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><p className="text-2xl font-extrabold text-slate-900">{center.value ?? format(total)}</p><p className="text-xs text-slate-500">{center.label}</p></div></div>}
      </div>
      <ul className="mt-3 space-y-1.5">
        {rows.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: color(d, i) }} />
            <span className="flex-1 capitalize text-slate-600">{d.name.replace(/_/g, " ")}</span>
            <b className="text-slate-900">{format(d.value)}</b><span className="w-10 text-right text-xs text-slate-400">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal ranking bars (top drivers, etc). */
export function RankBars({ data, valueKey, color = C.green, format = num, height }) {
  if (!data.length || !data.some((d) => d[valueKey] > 0)) return <Empty height={height || 200} />;
  const h = height || Math.max(160, data.length * 44);
  return (
    <div style={{ height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={96} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#475569" }} />
          <Tooltip content={<Tip fmt={{ [valueKey]: format }} />} cursor={{ fill: "#f1f5f4" }} />
          <Bar dataKey={valueKey} name="Earnings" fill={color} radius={[0, 8, 8, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------------------- activity + helpers ---------------------------- */
const KIND = {
  ride: [Car, "City ride", "bg-brand-100 text-brand-700"],
  airport: [Plane, "Airport pickup", "bg-sky-50 text-sky-600"],
  "rental-in": [Truck, "Truck rented", "bg-amber-50 text-amber-600"],
  "rental-out": [Warehouse, "Truck lent out", "bg-violet-50 text-violet-600"],
};
const CHIP = { completed: "bg-brand-100 text-brand-700", cancelled: "bg-rose-50 text-rose-600", declined: "bg-rose-50 text-rose-600", pending: "bg-amber-50 text-amber-700", negotiating: "bg-amber-50 text-amber-700", requested: "bg-amber-50 text-amber-700", returned: "bg-violet-50 text-violet-600" };

export function ActivityList({ items }) {
  if (!items?.length) return <Empty height={160} text="Your activity will show up here." />;
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((a, i) => {
        const [Icon, label, tone] = KIND[a.kind] || KIND.ride;
        return (
          <li key={i} className="flex items-center gap-3 py-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={18} /></span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-slate-900">{a.title}</p><p className="text-xs text-slate-500">{label} · {timeAgo(a.at)}</p></div>
            <div className="text-right"><p className="text-sm font-extrabold text-slate-900">{naira(a.amount)}</p><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold capitalize ${CHIP[a.status] || "bg-sky-50 text-sky-700"}`}>{a.status.replace(/_/g, " ")}</span></div>
          </li>
        );
      })}
    </ul>
  );
}

export function RangePicker({ value, onChange }) {
  return (
    <div role="tablist" aria-label="Time range" className="inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-100">
      {[7, 30, 90].map((d) => (
        <button key={d} role="tab" aria-selected={value === d} onClick={() => onChange(d)} className={`rounded-lg px-3.5 py-1.5 text-sm font-bold transition ${value === d ? "bg-brand-600 text-white" : "text-slate-500 hover:text-slate-800"}`}>{d} days</button>
      ))}
    </div>
  );
}

export const Quick = ({ icon: Icon, children, onClick }) => (
  <button onClick={onClick} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm ring-1 ring-slate-100 transition hover:text-brand-700 hover:ring-brand-200"><Icon size={16} className="text-brand-600" />{children}</button>
);

export const Banner = ({ tone = "amber", children, action }) => {
  const cls = tone === "rose" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-amber-200 bg-amber-50 text-amber-900";
  return <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm font-semibold ${cls}`}><span>{children}</span>{action}</div>;
};