// client/src/pages/Overview.jsx : one Overview for every role (client, driver, agent, admin), fed by GET /overview
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Activity, AlertTriangle, BadgeCheck, Banknote, Car, Copy, Gift, Inbox, MapPin, Navigation, Percent, Plane, Radio,
  Receipt, Route, ShieldCheck, Siren, Star, Truck, UserCheck, Users, Wallet, Warehouse, CalendarCheck, TrendingUp,
} from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { useAuth } from "../App.jsx";
import {
  ActivityList, Banner, C, ChartCard, ColumnChart, ComboChart, Donut, Quick, RangePicker, RankBars, StatCard, TrendChart,
  money, naira, num, sum,
} from "../components/overviewParts.jsx";

const Grid = ({ cols = "sm:grid-cols-2 xl:grid-cols-4", children }) => <div className={`grid gap-4 ${cols}`}>{children}</div>;
const rating = (r) => (r ? Number(r).toFixed(1) : "New");

/** Truck rental summary, shown for every role except admin. */
function TruckPanel({ t, go, days }) {
  const Mini = ({ label, value, sub }) => (
    <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="text-lg font-extrabold text-slate-900">{value}</p>{sub && <p className="text-[11px] text-slate-400">{sub}</p>}</div>
  );
  return (
    <ChartCard title="Truck rental" subtitle={`Last ${days} days`}>
      <div className="grid grid-cols-2 gap-3">
        <Mini label="Trucks I listed" value={t.listed} sub={`${t.live} live${t.inReview ? ` · ${t.inReview} in review` : ""}`} />
        <Mini label="Requests waiting" value={t.waiting} sub="for my trucks" />
        <Mini label="Rental income" value={money(t.income)} sub={`${t.rentedOut} rentals`} />
        <Mini label="Rented by me" value={t.rentedIn} sub={`${money(t.spend)} spent`} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-ghost !px-3 !py-1.5" onClick={() => go("browseTrucks")}><Truck size={14} />Find a truck</button>
        <button className="btn-ghost !px-3 !py-1.5" onClick={() => go("trucks")}><Warehouse size={14} />My trucks</button>
        {t.waiting > 0 && <button className="btn !px-3 !py-1.5" onClick={() => go("requests")}><Inbox size={14} />Review {t.waiting}</button>}
      </div>
    </ChartCard>
  );
}

/* --------------------------------- client ---------------------------------- */
export function ClientView({ d, days, go }) {
  const t = d.totals, tr = d.truck, rangeRides = sum(d.series, "rides");
  const rangeSpend = sum(d.series, "rideSpend") + sum(d.series, "rentalSpend");
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Quick icon={MapPin} onClick={() => go("book")}>Book a ride</Quick>
        <Quick icon={Plane} onClick={() => go("airport")}>Airport pickup</Quick>
        <Quick icon={Truck} onClick={() => go("browseTrucks")}>Rent a truck</Quick>
      </div>
      <Grid>
        <StatCard icon={Car} label="Completed rides" value={t.completed} sub={`${rangeRides} in the last ${days} days`} spark={d.series} sparkKey="rides" />
        <StatCard icon={Wallet} tone="amber" label="Spent on rides" value={money(t.spent)} sub={`${money(rangeSpend)} in ${days} days (incl. trucks)`} spark={d.series} sparkKey="rideSpend" />
        <StatCard icon={Route} tone="sky" label="Distance travelled" value={`${num(t.km)} km`} sub={`${t.cancelled} cancelled ride${t.cancelled === 1 ? "" : "s"}`} />
        <StatCard icon={Plane} tone="violet" label="Airport pickups" value={t.airport} sub="completed" />
        <StatCard icon={Truck} label="Trucks I rented" value={tr.rentedIn} sub={`${money(tr.spend)} in ${days} days`} />
        <StatCard icon={Warehouse} tone="sky" label="Trucks I listed" value={tr.listed} sub={`${tr.live} live · ${tr.waiting} request${tr.waiting === 1 ? "" : "s"} waiting`} />
        <StatCard icon={Star} tone="amber" label="My rating" value={rating(d.profile.rating)} sub="given by drivers" />
        <StatCard icon={Gift} tone="rose" label="Loyalty points" value={num(d.profile.loyaltyPoints)} sub={`${d.profile.referrals} friend${d.profile.referrals === 1 ? "" : "s"} referred`} />
      </Grid>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Spending" subtitle={`Rides and truck rentals, last ${days} days`} right={<b className="text-lg text-brand-700">{naira(rangeSpend)}</b>}>
          <TrendChart data={d.series} series={[{ key: "rideSpend", label: "Rides", color: C.green, money: true, stack: "s" }, { key: "rentalSpend", label: "Truck rentals", color: C.amber, money: true, stack: "s" }]} />
        </ChartCard>
        <ChartCard title="Ride types" subtitle="All completed rides"><Donut data={d.byService} center={{ label: "rides", value: t.completed }} /></ChartCard>
        <ChartCard className="lg:col-span-2" title="Rides per day" subtitle={`Last ${days} days`}><ColumnChart data={d.series} series={[{ key: "rides", label: "Rides", color: C.green }]} /></ChartCard>
        <ChartCard title="How you pay" subtitle="Completed rides"><Donut data={d.byPayment} /></ChartCard>
        <ChartCard className="lg:col-span-2" title="Recent activity" subtitle="Rides and truck rentals"><ActivityList items={d.recent} /></ChartCard>
        <TruckPanel t={tr} go={go} days={days} />
      </div>
    </>
  );
}

/* --------------------------------- driver ---------------------------------- */
export function DriverView({ d, days, go }) {
  const t = d.totals, c = d.commission, s = d.status;
  const offerTotal = d.offers.accepted + d.offers.negotiated + d.offers.rejected;
  return (
    <>
      {s.forcedOffline && <Banner tone="rose" action={<button className="btn !bg-rose-600 !py-1.5" onClick={() => go("dues")}>Open weekly dues</button>}><AlertTriangle className="mr-2 inline" size={16} />You have been set offline by admin{s.offlineReason ? `: ${s.offlineReason}` : "."}</Banner>}
      {!s.forcedOffline && c.overdue > 0 && <Banner action={<button className="btn !py-1.5" onClick={() => go("dues")}>Pay now</button>}><Receipt className="mr-2 inline" size={16} />You have {naira(c.overdue)} in overdue weekly commission. Pay it to avoid being set offline.</Banner>}
      <div className="flex flex-wrap gap-2">
        <Quick icon={Navigation} onClick={() => go("drive")}>{s.online ? "Open ride requests" : "Go online"}</Quick>
        <Quick icon={Wallet} onClick={() => go("dues")}>Weekly dues</Quick>
        <Quick icon={Warehouse} onClick={() => go("trucks")}>My trucks</Quick>
      </div>
      <Grid>
        <StatCard icon={Banknote} label={`Earnings (${days} days)`} value={money(sum(d.series, "earnings"))} sub={`${sum(d.series, "trips")} trips`} spark={d.series} sparkKey="earnings" />
        <StatCard icon={Car} tone="sky" label="Completed trips" value={t.trips} sub={`${t.cancelled} cancelled · ${num(t.km)} km`} spark={d.series} sparkKey="trips" />
        <StatCard icon={Star} tone="amber" label="My rating" value={rating(d.rating)} sub={`${d.ratingCount} review${d.ratingCount === 1 ? "" : "s"}`} />
        <StatCard icon={TrendingUp} tone="violet" label="Offer acceptance" value={d.acceptance == null ? "—" : `${d.acceptance}%`} sub={`${d.offers.accepted + d.offers.negotiated} of ${offerTotal} offers taken`} />
        <StatCard icon={Percent} tone="amber" label="Commission this week" value={money(c.weekDue)} sub={`${c.rate}% of ${money(c.weekGross)} · ${c.weekRides} trips`} />
        <StatCard icon={Receipt} tone={c.overdue ? "rose" : "green"} label="Overdue balance" value={money(c.overdue)} sub={c.overdue ? "Please pay in Weekly dues" : "You are up to date"} />
        <StatCard icon={Radio} tone={s.forcedOffline ? "rose" : s.online ? "green" : "sky"} label="Status" value={s.forcedOffline ? "Set offline" : s.online ? "Online" : "Offline"} sub={s.approvedTypes.length ? `Approved: ${s.approvedTypes.join(", ")}` : "No ride types approved yet"} />
        <StatCard icon={Plane} tone="violet" label="Airport trips" value={t.airport} sub={s.verified ? "Verified driver" : "Awaiting verification"} />
      </Grid>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Earnings and trips" subtitle={`Last ${days} days`} right={<b className="text-lg text-brand-700">{naira(sum(d.series, "earnings"))}</b>}>
          <ComboChart data={d.series} bar={{ key: "earnings", label: "Earnings", color: C.green, money: true }} line={{ key: "trips", label: "Trips", color: C.sky }} />
        </ChartCard>
        <ChartCard title="Earnings by service" subtitle="All time"><Donut data={d.byService} format={money} center={{ label: "total", value: money(t.earnings) }} /></ChartCard>
        <ChartCard title="Ratings received" subtitle="How riders rated you"><ColumnChart xKey="stars" data={d.ratings} series={[{ key: "count", label: "Ratings", color: C.amber }]} /></ChartCard>
        <ChartCard title="How you answer requests" subtitle="All time"><Donut data={[{ name: "accepted", value: d.offers.accepted }, { name: "negotiated", value: d.offers.negotiated }, { name: "rejected", value: d.offers.rejected }]} center={{ label: "responses", value: offerTotal }} /></ChartCard>
        <TruckPanel t={d.truck} go={go} days={days} />
        <ChartCard className="lg:col-span-3" title="Recent activity" subtitle="Trips and truck rentals"><ActivityList items={d.recent} /></ChartCard>
      </div>
    </>
  );
}

/* ---------------------------------- agent ---------------------------------- */
export function AgentView({ d, days, go }) {
  const t = d.totals, [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(`${location.origin}/signup?ref=${d.profile.referralCode}`); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <>
      {t.drivers === 0 && (
        <Banner action={<button className="btn !py-1.5" onClick={copy}><Copy size={14} />{copied ? "Copied" : "Copy your invite link"}</button>}>
          <UserCheck className="mr-2 inline" size={16} />No drivers yet. Drivers who sign up with your referral link ({d.profile.referralCode}) appear here.
        </Banner>
      )}
      <div className="flex flex-wrap gap-2">
        <Quick icon={Users} onClick={() => go("drivers")}>My drivers</Quick>
        <Quick icon={Copy} onClick={copy}>{copied ? "Link copied" : "Copy invite link"}</Quick>
        <Quick icon={Warehouse} onClick={() => go("trucks")}>My trucks</Quick>
      </div>
      <Grid>
        <StatCard icon={Users} label="Drivers onboarded" value={t.drivers} sub={`${t.approved} approved · ${t.verified} verified`} />
        <StatCard icon={Activity} tone="sky" label={`Active drivers (${days}d)`} value={t.active} sub={`of ${t.drivers} drivers`} />
        <StatCard icon={Banknote} tone="amber" label="Network earnings" value={money(t.earnings)} sub={`last ${days} days`} spark={d.series} sparkKey="earnings" />
        <StatCard icon={Car} tone="violet" label="Network trips" value={num(t.trips)} sub={`last ${days} days`} spark={d.series} sparkKey="trips" />
        <StatCard icon={Radio} label="Online now" value={t.onlineNow} sub="drivers taking rides" />
        <StatCard icon={BadgeCheck} tone="sky" label="Approved drivers" value={t.approved} sub="can receive rides" />
        <StatCard icon={Star} tone="amber" label="Average driver rating" value={rating(t.avgRating)} sub="across your drivers" />
        <StatCard icon={Gift} tone="rose" label="Loyalty points" value={num(d.profile.loyaltyPoints)} sub={`${d.profile.referrals} people referred`} />
      </Grid>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Network earnings and trips" subtitle={`All your drivers, last ${days} days`} right={<b className="text-lg text-brand-700">{naira(t.earnings)}</b>}>
          <ComboChart data={d.series} bar={{ key: "earnings", label: "Earnings", color: C.green, money: true }} line={{ key: "trips", label: "Trips", color: C.sky }} />
        </ChartCard>
        <ChartCard title="Driver status" subtitle="Ride-type approval"><Donut data={d.status} center={{ label: "drivers", value: t.drivers }} /></ChartCard>
        <ChartCard className="lg:col-span-2" title="New sign-ups from your link" subtitle={`Last ${days} days`}>
          <ColumnChart stacked data={d.series} series={[{ key: "newDrivers", label: "Drivers", color: C.green }]} />
        </ChartCard>
        <ChartCard title="Top drivers" subtitle={`By earnings, last ${days} days`}><RankBars data={d.top} valueKey="earnings" format={money} /></ChartCard>

        <ChartCard className="lg:col-span-2" title="Driver leaderboard" subtitle="Your drivers at a glance">
          {!d.top.length ? <p className="py-8 text-center text-sm text-slate-400">No drivers yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="text-xs uppercase text-slate-400"><tr><th className="pb-2">Driver</th><th>Trips</th><th>Earnings</th><th>Rating</th><th className="text-right">Status</th></tr></thead>
                <tbody>{d.top.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100">
                    <td className="py-2.5"><span className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-brand-100 text-xs font-bold text-brand-700">{r.picture ? <img src={r.picture} alt="" className="h-full w-full object-cover" /> : r.name[0]}</span><b className="text-slate-800">{r.name}</b></span></td>
                    <td>{r.trips}</td><td className="font-semibold">{naira(r.earnings)}</td><td>★ {rating(r.rating)}</td>
                    <td className="text-right"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.online ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-500"}`}>{r.online ? "Online" : "Offline"}</span></td>
                  </tr>))}</tbody>
              </table>
            </div>
          )}
        </ChartCard>
        <TruckPanel t={d.truck} go={go} days={days} />
        <ChartCard className="lg:col-span-3" title="My recent activity" subtitle="Rides and truck rentals"><ActivityList items={d.recent} /></ChartCard>
      </div>
    </>
  );
}

/* ---------------------------------- admin ---------------------------------- */
export function AdminView({ d, days, go }) {
  const a = d.attention, r = d.rides;
  const Alert = ({ n, label, tab, tone = "amber", icon: Icon }) => (
    <button onClick={() => go(tab)} className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition hover:shadow-md ${n ? (tone === "rose" ? "border-rose-200 bg-rose-50" : "border-amber-200 bg-amber-50") : "border-slate-100 bg-white"}`}>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${n ? (tone === "rose" ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-600") : "bg-slate-100 text-slate-400"}`}><Icon size={20} /></span>
      <span><b className="block text-2xl font-extrabold text-slate-900">{n}</b><span className="text-xs font-semibold text-slate-500">{label}</span></span>
    </button>
  );
  return (
    <>
      <section aria-label="Needs attention">
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-slate-500">Needs your attention</h2>
        <Grid cols="grid-cols-2 lg:grid-cols-5">
          <Alert n={a.driverApprovals} label="Driver ride-type approvals" tab="requests" icon={ShieldCheck} />
          <Alert n={a.truckApprovals} label="Truck listings to review" tab="approvetrucks" icon={Truck} />
          <Alert n={a.invoicesInReview} label="Commission payments to confirm" tab="commission" icon={Receipt} />
          <Alert n={a.openReports} label="Open reports" tab="users" icon={AlertTriangle} />
          <Alert n={a.sos} label={`SOS alerts (${days}d)`} tab="users" tone="rose" icon={Siren} />
        </Grid>
      </section>

      <Grid>
        <StatCard icon={Users} label="Total users" value={num(d.users.total)} sub={`${d.users.clients} clients · ${d.users.drivers} drivers · ${d.users.agents} agents`} />
        <StatCard icon={Car} tone="sky" label={`Rides (${days} days)`} value={num(r.total)} sub={`${r.completed} completed · ${r.cancelled} cancelled`} spark={d.series} sparkKey="rides" />
        <StatCard icon={Banknote} tone="amber" label="Ride revenue" value={money(r.gmv)} sub={`${num(r.km)} km driven`} spark={d.series} sparkKey="gmv" />
        <StatCard icon={Truck} tone="violet" label="Truck rental revenue" value={money(d.fleet.rentalGmv)} sub={`${d.fleet.live} trucks live`} spark={d.series} sparkKey="rentals" />
        <StatCard icon={Percent} label="Commission collected" value={money(d.commission.collected)} sub={`${money(d.commission.accruedThisWeek)} accruing this week`} />
        <StatCard icon={Receipt} tone={d.commission.outstanding ? "rose" : "green"} label="Outstanding commission" value={money(d.commission.outstanding)} sub="unpaid or awaiting review" />
        <StatCard icon={Radio} tone="sky" label="Drivers online now" value={d.onlineDrivers} sub={`${r.live} rides live · ${r.searching} searching`} />
        <StatCard icon={CalendarCheck} tone="violet" label="Rentals (period)" value={d.rentalStatus.reduce((x, y) => x + y.value, 0)} sub={`${d.rentalStatus.find((s) => s.name === "requested")?.value || 0} awaiting owners`} />
      </Grid>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Platform revenue" subtitle={`Rides and truck rentals, last ${days} days`} right={<b className="text-lg text-brand-700">{naira(r.gmv + d.fleet.rentalGmv)}</b>}>
          <TrendChart data={d.series} series={[{ key: "gmv", label: "Ride revenue", color: C.green, money: true, stack: "s" }, { key: "rentals", label: "Truck rentals", color: C.amber, money: true, stack: "s" }]} />
        </ChartCard>
        <ChartCard title="Revenue mix" subtitle="Where the money comes from"><Donut data={d.serviceMix} format={money} /></ChartCard>
        <ChartCard className="lg:col-span-2" title="New sign-ups" subtitle={`By role, last ${days} days`}>
          <ColumnChart stacked data={d.signups} series={[{ key: "clients", label: "Clients", color: C.green }, { key: "drivers", label: "Drivers", color: C.sky }, { key: "agents", label: "Agents", color: C.violet }]} />
        </ChartCard>
        <ChartCard title="Rides by status" subtitle={`Last ${days} days`}><Donut data={d.byStatus} center={{ label: "rides", value: r.total }} /></ChartCard>
        <ChartCard className="lg:col-span-2" title="Completed rides per day" subtitle={`Last ${days} days`}><ColumnChart data={d.series} series={[{ key: "rides", label: "Completed rides", color: C.green }]} /></ChartCard>
        <ChartCard title="Rentals by status" subtitle={`Last ${days} days`}><Donut data={d.rentalStatus} /></ChartCard>
        <ChartCard className="lg:col-span-3" title="Top drivers" subtitle={`By earnings, last ${days} days`}><RankBars data={d.topDrivers} valueKey="earnings" format={money} /></ChartCard>
      </div>
    </>
  );
}

/* ------------------------------- the dashboard ------------------------------ */
const EVENTS = ["ride:completed", "ride:assigned", "ride:cancelled", "rental:requested", "rental:updated", "notification"];
const VIEWS = { client: ClientView, driver: DriverView, agent: AgentView, admin: AdminView };
const SUBTITLE = {
  client: "Here is everything you have done on eDrive.",
  driver: "Your earnings, trips and weekly commission at a glance.",
  agent: "How the drivers you onboarded are performing.",
  admin: "A live view of the whole platform.",
};

export default function Overview() {
  const { user } = useAuth();
  const [, setQ] = useSearchParams();
  const [days, setDays] = useState(30);
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const timer = useRef();

  const load = useCallback(() => api(`/overview?days=${days}`).then((x) => { setD(x); setErr(""); }).catch((x) => setErr(x.message)), [days]);
  useEffect(() => { setD(null); load(); }, [days]);

  // Real time: refresh (debounced) when something relevant happens
  useEffect(() => {
    const s = getSocket(), bump = () => { clearTimeout(timer.current); timer.current = setTimeout(load, 1500); };
    EVENTS.forEach((e) => s.on(e, bump));
    return () => { EVENTS.forEach((e) => s.off(e, bump)); clearTimeout(timer.current); };
  }, [load]);

  const hour = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const View = VIEWS[user.role] || ClientView;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{greeting}, {user.firstName}</h2>
          <p className="text-slate-500">{SUBTITLE[user.role]}</p>
        </div>
        <RangePicker value={days} onChange={setDays} />
      </div>

      {err && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{err}</p>}
      {!d && !err && (
        <div className="space-y-4" aria-busy="true">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-white" />)}</div>
          <div className="grid gap-4 lg:grid-cols-3"><div className="h-80 animate-pulse rounded-2xl bg-white lg:col-span-2" /><div className="h-80 animate-pulse rounded-2xl bg-white" /></div>
        </div>
      )}
      {d && <View d={d} days={days} go={(tab) => setQ({ tab })} />}
    </div>
  );
}