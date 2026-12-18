// client/src/pages/Dashboard.jsx : one dashboard for every role, with a sidebar that groups related pages into dropdowns
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CalendarCheck, CalendarClock, Car, ChevronDown, Gift, GraduationCap, History, Inbox, KeyRound, LayoutDashboard, ListChecks, LogOut, MapPin, Menu,
  MessageSquare, MoreHorizontal, Navigation, Percent, Plane, Search, ShieldCheck, Truck, UserCheck, UserRound,
  Users as UsersIcon, Wallet, Warehouse, X,
} from "lucide-react";
import { api } from "../api.js";
import { getSocket } from "../socket.js";
import { Logo } from "../components/ui.jsx";
import Toasts from "../components/Toasts.jsx";
import NotificationBell from "../components/NotificationBell.jsx";
import ActiveRideDock from "../components/ActiveRideDock.jsx";
import { useAuth } from "../App.jsx";

import { Overviews, Drivers, Referrals, Profile, Users } from "./Tabs.jsx";
import BookRide from "./BookRide.jsx";
import RideHistory from "./RideHistory.jsx";
import DriverConsole from "./DriverConsole.jsx";
import DriverEarnings from "./DriverEarnings.jsx";
import TruckBrowse from "./TruckBrowse.jsx";
import Rentals from "./Rental.jsx";
import OwnerRequests from "./OwnerRequest.jsx";
import MyTrucks from "./MyTrucks.jsx";
import AdminRequests from "./admin/AdminRequest.jsx";
import AdminCommission from "./admin/AdminCommision.jsx";
import AdminTrucks from "./admin/AdminTrucks.jsx";
import ScheduleBrowse from "./ScheduleBrowse.jsx";
import MySchedules from "./MySchedules.jsx";
import StudentRide from "./StudentRide.jsx";

// Airport pickup is the same booking screen, with the pickup chosen by state and airport
const AirportPickup = () => <BookRide mode="airport" />;

/* -------------------------------------------------------------------------- */
/*  Sidebar structure                                                         */
/*  T = one page.  G = a dropdown group of related pages.                     */
/* -------------------------------------------------------------------------- */
const T = (id, label, icon, C) => ({ id, label, icon, C });
const G = (group, label, icon, items) => ({ group, label, icon, items });
const L = (id, label, icon) => ({ id, label, icon }); // external link under "More"

// Older or alternative tab names still work (notification and email links use them)
const ALIASES = { rentals: "rental", fleet: "trucks", "truck-approvals": "approvetrucks", airportPickup: "airport" };

const EDRIVERS_URL = `${import.meta.env.VITE_EDRIVERS_URL}/loginfromotherweb`;

const common = [
  T("referrals", "Referrals & loyalty points", Gift, Referrals),
  T("profile", "My profile & security", UserRound, Profile),
];

// Every member can rent trucks AND list their own, so everyone gets this group
const TRUCK_RENTAL = G("truck-rental", "Truck rental", Truck, [
  T("browseTrucks", "Find a truck to rent", Search, TruckBrowse),
  T("rental", "My truck bookings & chats", MessageSquare, Rentals),
  T("requests", "Requests for my trucks", Inbox, OwnerRequests),
  T("trucks", "My listed trucks", Warehouse, MyTrucks),
]);


const SCHEDULED = G("scheduled", "Scheduled rides", CalendarClock, [
  T("schedules", "Find a scheduled ride", Search, ScheduleBrowse),
  T("my-schedules", "My posted rides & requests", ListChecks, MySchedules),
]);

const TABS = {
  client: [
    T("overview", "Overview", LayoutDashboard, Overviews),
    G("rides", "Rides", Car, [
      T("book", "Book a ride", MapPin, BookRide),
   
      T("student", "Student ride (discounted fares)", GraduationCap, StudentRide),
      T("airport", "Airport pickup (choose state & airport)", Plane, AirportPickup),
      T("rides", "My ride history", History, RideHistory),
    ]),
      SCHEDULED,
    TRUCK_RENTAL,
  
    ...common,
  ],
  driver: [
    T("overview", "Overview", LayoutDashboard, Overviews),
    G("driving", "Driving", Navigation, [
      T("drive", "Go online & take rides", Navigation, DriverConsole),
      T("trips", "My trip history", History, RideHistory),
      T("dues", "Weekly commission dues", Wallet, DriverEarnings),
    ]),
        SCHEDULED,
    TRUCK_RENTAL,

    ...common,
  ],
  agent: [
    T("overview", "Overview", LayoutDashboard, Overviews),
    T("drivers", "Drivers I onboarded", UsersIcon, Drivers),
        SCHEDULED,
    TRUCK_RENTAL,

    ...common,
  ],
  admin: [
    T("overview", "Overview", LayoutDashboard, Overviews),
    G("approvals", "Approvals", ShieldCheck, [
      T("requests", "Driver ride-type approvals", ShieldCheck, AdminRequests),
      T("approvetrucks", "Truck listing approvals", Truck, AdminTrucks),
    ]),
    T("users", "All users", UsersIcon, Users),
    T("commission", "Weekly commission & bank details", Percent, AdminCommission),
    ...common,
  ],
};

// External "More" links (client and driver only)
const MORE_LINKS = {
  client: [L("rent-out", "Rent out your car", KeyRound), L("rent", "Rent a car", Car), L("hire", "Hire a driver", UserCheck)],
  driver: [L("rent-out", "Rent out your car", KeyRound), L("rent", "Rent a car", Car)],
};

const flatten = (list) => list.flatMap((e) => (e.group ? e.items : [e]));

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [q, setQ] = useSearchParams();
  const [drawer, setDrawer] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [manual, setManual] = useState({});   // groups the user opened or closed by hand
  const [waiting, setWaiting] = useState(0);  // rental requests waiting for me as a truck owner

  const entries = TABS[user.role];
  const all = flatten(entries);
  const wanted = ALIASES[q.get("tab")] || q.get("tab");
  const active = all.find((t) => t.id === wanted) || all[0];
  const Active = active.C;
  const moreLinks = MORE_LINKS[user.role] || [];
  const groupOf = (id) => entries.find((e) => e.group && e.items.some((i) => i.id === id))?.group;

  // Live count of requests waiting for me (shown on the sidebar)
  useEffect(() => {
    if (user.role === "admin") return;
    const s = getSocket();
    const load = () => api("/rentals?as=owner&status=requested&limit=1").then((d) => setWaiting(d.total)).catch(() => {});
    load();
    s.on("rental:requested", load); s.on("rental:updated", load);
    return () => { s.off("rental:requested", load); s.off("rental:updated", load); };
  }, [user.role]);

  // A link to ?open=<rentalId> lands on the right side of that rental (my booking, or a request for my truck)
  const openId = q.get("open");
  useEffect(() => {
    if (!openId) return;
    api(`/rentals/${openId}`)
      .then((d) => { const tab = d.role === "owner" ? "requests" : "rental"; if (wanted !== tab) setQ({ tab, open: openId }, { replace: true }); })
      .catch(() => {});
  }, [openId]);

  const go = (id) => {
    setQ({ tab: id });
    setDrawer(false);
    const g = groupOf(id);
    if (g) setManual((m) => ({ ...m, [g]: true })); // opening a page opens its group
  };
  const isExpanded = (g) => manual[g.group] ?? g.items.some((i) => i.id === active.id);
  const badgeFor = (id) => (id === "requests" && user.role !== "admin" ? waiting : 0);
  const groupBadge = (g) => g.items.reduce((n, i) => n + badgeFor(i.id), 0);

  const Badge = ({ n }) => n > 0 ? <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-900">{n}</span> : null;

  const TabButton = ({ tab, child }) => (
    <button
      onClick={() => go(tab.id)}
      aria-current={active.id === tab.id ? "page" : undefined}
      className={`flex w-full items-center gap-3 rounded-xl px-3 ${child ? "py-2" : "py-2.5"} text-left text-sm font-semibold transition ${active.id === tab.id ? "bg-white text-brand-700" : "text-brand-100 hover:bg-white/10"}`}
    >
      <tab.icon size={child ? 16 : 18} className="shrink-0" />
      <span className="flex-1">{tab.label}</span>
      <Badge n={badgeFor(tab.id)} />
    </button>
  );

  const nav = (
    <nav className="flex h-full flex-col overflow-y-auto bg-brand-900 p-5 text-white">
      <div className="mb-8 flex items-center justify-between">
        <Logo light />
        <button className="lg:hidden" aria-label="Close menu" onClick={() => setDrawer(false)}><X /></button>
      </div>

      <ul className="space-y-1">
        {entries.map((e) =>
          e.group ? (
            <li key={e.group}>
              <button
                onClick={() => setManual((m) => ({ ...m, [e.group]: !isExpanded(e) }))}
                aria-expanded={isExpanded(e)}
                aria-controls={`group-${e.group}`}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-brand-100 transition hover:bg-white/10"
              >
                <e.icon size={18} />
                <span className="flex-1 text-left">{e.label}</span>
                {!isExpanded(e) && <Badge n={groupBadge(e)} />}
                <ChevronDown size={16} className={`transition-transform ${isExpanded(e) ? "rotate-180" : ""}`} />
              </button>
              {isExpanded(e) && (
                <ul id={`group-${e.group}`} className="mb-1 ml-5 mt-1 space-y-1 border-l border-white/15 pl-3">
                  {e.items.map((tab) => <li key={tab.id}><TabButton tab={tab} child /></li>)}
                </ul>
              )}
            </li>
          ) : (
            <li key={e.id}><TabButton tab={e} /></li>
          )
        )}

        {moreLinks.length > 0 && (
          <li>
            <button
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-controls="more-links"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-brand-100 transition hover:bg-white/10"
            >
              <MoreHorizontal size={18} />
              <span className="flex-1 text-left">More</span>
              <ChevronDown size={16} className={`transition-transform ${moreOpen ? "rotate-180" : ""}`} />
            </button>
            {moreOpen && (
              <ul id="more-links" className="mb-1 ml-5 mt-1 space-y-1 border-l border-white/15 pl-3">
                {moreLinks.map(({ id, label, icon: I }) => (
                  <li key={id}>
                    <a href={EDRIVERS_URL} onClick={() => setDrawer(false)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-brand-100 transition hover:bg-white/10">
                      <I size={16} />{label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )}
      </ul>

      <button onClick={logout} className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-brand-100 hover:bg-white/10">
        <LogOut size={18} />Log out
      </button>
    </nav>
  );

  return (
    <div className="min-h-screen bg-brand-50/40 lg:grid lg:grid-cols-[280px_1fr]">
      <Toasts />
      <ActiveRideDock tab={active.id} goTo={go} />

      <aside className="sticky top-0 hidden h-screen lg:block">{nav}</aside>

      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setDrawer(false)}>
          <div className="h-full w-72" onClick={(e) => e.stopPropagation()}>{nav}</div>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-100 bg-white/90 px-5 py-3 backdrop-blur">
          <button className="lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu /></button>
          <h1 className="text-lg font-extrabold">{active.label}</h1>
          <div className="ml-auto"><NotificationBell /></div>
        </header>
        <main className="mx-auto max-w-5xl p-5"><Active /></main>
      </div>
    </div>
  );
}


















