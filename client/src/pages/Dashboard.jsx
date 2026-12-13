// import { useState } from "react";
// import { useSearchParams } from "react-router-dom";
// import {
//   LayoutDashboard,
//   Car,
//   MapPin,
//   Gift,
//   UserRound,
//   Users as UsersIcon,
//   LogOut,
//   Menu,
//   X,
//   ShieldCheck,
//   Navigation,
//   Percent,
//   Wallet,
// } from "lucide-react";
// import { Logo } from "../components/ui.jsx";
// import Toasts from "../components/Toasts.jsx";
// import { useAuth } from "../App.jsx";
// import BookRide from "./BookRide.jsx";
// import DriverConsole from "./DriverConsole.jsx";
// import AdminRequests from "./admin/AdminRequest.jsx";
// import {
//   Overview,
//   Rides,
//   Trips,
//   Drivers,
//   Referrals,
//   Profile,
//   Users,
// } from "./Tabs.jsx";
// import DriverEarnings from "./DriverEarnings.jsx";
// import AdminCommission from "./admin/AdminCommision.jsx";
// import ActiveRideDock from "../components/ActiveRideDock.jsx";
// // Helper to define a tab: id (used in ?tab=), label, sidebar icon, and component
// const T = (id, label, icon, C) => ({ id, label, icon, C });

// // Tabs shared by every role
// const common = [
//   T("referrals", "Referrals", Gift, Referrals),
//   T("profile", "Profile", UserRound, Profile),
// ];

// // Tabs per user role
// const TABS = {
//   client: [
//     T("overview", "Overview", LayoutDashboard, Overview),
//     T("book", "Book a ride", MapPin, BookRide),
//     T("rides", "My rides", Car, Rides),
//     ...common,
//   ],
//   driver: [
//     T("overview", "Overview", LayoutDashboard, Overview),
//     T("drive", "Drive", Navigation, DriverConsole),
//     T("trips", "Trips", Car, Trips),
//     T("dues", "Weekly dues", Wallet, DriverEarnings),
//     ...common,
//   ],
//   agent: [
//     T("overview", "Overview", LayoutDashboard, Overview),
//     T("drivers", "My drivers", UsersIcon, Drivers),
//     ...common,
//   ],
//   admin: [
//     T("overview", "Overview", LayoutDashboard, Overview),
//     T("users", "Users", UsersIcon, Users),
//     T("requests", "Driver approvals", ShieldCheck, AdminRequests),
//     T("commission", "Commission", Percent, AdminCommission),
//     ...common,
//   ],
// };

// export default function Dashboard() {
//   const { user, logout } = useAuth();
//   const [q, setQ] = useSearchParams();
//   const [open, setOpen] = useState(false);

//   const tabs = TABS[user.role];
//   const active = tabs.find((t) => t.id === q.get("tab")) || tabs[0];
//   const Active = active.C;

//   // Sidebar, reused for desktop and the mobile drawer
//   const nav = (
//     <nav className="flex h-full flex-col bg-brand-900 p-5 text-white">
//       <div className="mb-8 flex items-center justify-between">
//         <Logo light />
//         <button
//           className="lg:hidden"
//           aria-label="Close menu"
//           onClick={() => setOpen(false)}
//         >
//           <X />
//         </button>
//       </div>

//       <ul className="space-y-1">
//         {tabs.map(({ id, label, icon: I }) => (
//           <li key={id}>
//             <button
//               onClick={() => {
//                 setQ({ tab: id });
//                 setOpen(false);
//               }}
//               aria-current={active.id === id ? "page" : undefined}
//               className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
//                 active.id === id
//                   ? "bg-white text-brand-700"
//                   : "text-brand-100 hover:bg-white/10"
//               }`}
//             >
//               <I size={18} />
//               {label}
//             </button>
//           </li>
//         ))}
//       </ul>

//       <button
//         onClick={logout}
//         className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-brand-100 hover:bg-white/10"
//       >
//         <LogOut size={18} />
//         Log out
//       </button>
//     </nav>
//   );

//   return (
//     <div className="min-h-screen bg-brand-50/40 lg:grid lg:grid-cols-[260px_1fr]">
//       {/* Real-time notifications */}
//       <Toasts />
// <ActiveRideDock tab={active.id} goTo={(id) => setQ({ tab: id })} />
//       {/* Desktop sidebar */}
//       <aside className="sticky top-0 hidden h-screen lg:block">{nav}</aside>

//       {/* Mobile drawer */}
//       {open && (
//         <div
//           className="fixed inset-0 z-40 bg-black/40 lg:hidden"
//           onClick={() => setOpen(false)}
//         >
//           <div className="h-full w-72" onClick={(e) => e.stopPropagation()}>
//             {nav}
//           </div>
//         </div>
//       )}

//       {/* Main content */}
//       <div>
//         <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-100 bg-white/90 px-5 py-4 backdrop-blur">
//           <button
//             className="lg:hidden"
//             aria-label="Open menu"
//             onClick={() => setOpen(true)}
//           >
//             <Menu />
//           </button>
//           <h1 className="text-lg font-extrabold">{active.label}</h1>
//         </header>

//         <main className="mx-auto max-w-5xl p-5">
//           <Active />
//         </main>
//       </div>
//     </div>
//   );
// }



import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LayoutDashboard,
  Car,
  MapPin,
  Gift,
  UserRound,
  Users as UsersIcon,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Navigation,
  Percent,
  Wallet,
  KeyRound,
  UserCheck,
  ChevronDown,
  MoreHorizontal,
} from "lucide-react";
import { Logo } from "../components/ui.jsx";
import Toasts from "../components/Toasts.jsx";
import { useAuth } from "../App.jsx";
import BookRide from "./BookRide.jsx";
import DriverConsole from "./DriverConsole.jsx";
import AdminRequests from "./admin/AdminRequest.jsx";
import {
  Overview,
  Rides,
  Trips,
  Drivers,
  Referrals,
  Profile,
  Users,
} from "./Tabs.jsx";
import DriverEarnings from "./DriverEarnings.jsx";
import AdminCommission from "./admin/AdminCommision.jsx";
import ActiveRideDock from "../components/ActiveRideDock.jsx";
import { RentalStatus } from "../components/rentalUi.jsx";
import Rentals from "./Rental.jsx";
import MyTrucks from "./MyTrucks.jsx";
import TruckBrowse from "./TruckBrowse.jsx";
import AdminTrucks from "./admin/AdminTrucks.jsx";

// Helper to define a tab: id (used in ?tab=), label, sidebar icon, and component
const T = (id, label, icon, C) => ({ id, label, icon, C });

// Helper to define an external link shown under the "More" dropdown
const L = (id, label, icon) => ({ id, label, icon });

// Where every "More" link sends the user
const EDRIVERS_URL = `${import.meta.env.VITE_EDRIVERS_URL}/loginfromotherweb`;

// Tabs shared by every role
const common = [
  T("referrals", "Referrals", Gift, Referrals),
  T("profile", "Profile", UserRound, Profile),
];

// Tabs per user role
const TABS = {
  client: [
    T("overview", "Overview", LayoutDashboard, Overview),
    T("book", "Book a ride", MapPin, BookRide),
    T("rides", "My Rides", Car, Rides),
    T("trucks", "My Trucks", Car, MyTrucks),
    T("browseTrucks", "Browse Trucks", Car, TruckBrowse),
    T("rental", "Rentals", Car, Rentals),
    ...common,
  ],
  driver: [
    T("overview", "Overview", LayoutDashboard, Overview),
    T("drive", "Drive", Navigation, DriverConsole),
    T("trips", "Trips", Car, Trips),
        T("trucks", "My Trucks", Car, MyTrucks),
    T("browseTrucks", "Browse Trucks", Car, TruckBrowse),
      T("rental", "Rentals", Car, Rentals),
    T("dues", "Weekly dues", Wallet, DriverEarnings),

    ...common,
  ],
  agent: [
    T("overview", "Overview", LayoutDashboard, Overview),
    T("drivers", "My drivers", UsersIcon, Drivers),
    ...common,
  ],
  admin: [
    T("overview", "Overview", LayoutDashboard, Overview),
    T("users", "Users", UsersIcon, Users),
    T("requests", "Driver approvals", ShieldCheck, AdminRequests),
    T("approvetrucks", "Approve Trucks", Percent, AdminTrucks),
    T("commission", "Commission", Percent, AdminCommission),
    ...common,
  ],
};

// "More" dropdown links per role (roles not listed get no dropdown)
const MORE_LINKS = {
  client: [
    L("rent-out", "Rent out your car", KeyRound),
    L("rent", "Rent a car", Car),
    L("hire", "Hire a driver", UserCheck),
  ],
  driver: [
    L("rent-out", "Rent out your car", KeyRound),
    L("rent", "Rent a car", Car),
  ],
};

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [q, setQ] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const tabs = TABS[user.role];
  const moreLinks = MORE_LINKS[user.role] || [];
  const active = tabs.find((t) => t.id === q.get("tab")) || tabs[0];
  const Active = active.C;

  // Sidebar, reused for desktop and the mobile drawer
  const nav = (
    <nav className="flex h-full flex-col overflow-y-auto bg-brand-900 p-5 text-white">
      <div className="mb-8 flex items-center justify-between">
        <Logo light />
        <button
          className="lg:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        >
          <X />
        </button>
      </div>

      <ul className="space-y-1">
        {tabs.map(({ id, label, icon: I }) => (
          <li key={id}>
            <button
              onClick={() => {
                setQ({ tab: id });
                setOpen(false);
              }}
              aria-current={active.id === id ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                active.id === id
                  ? "bg-white text-brand-700"
                  : "text-brand-100 hover:bg-white/10"
              }`}
            >
              <I size={18} />
              {label}
            </button>
          </li>
        ))}

        {/* "More" dropdown (client and driver only) */}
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
              <ChevronDown
                size={16}
                className={`transition-transform ${moreOpen ? "rotate-180" : ""}`}
              />
            </button>

            {moreOpen && (
              <ul id="more-links" className="mt-1 space-y-1 pl-4">
                {moreLinks.map(({ id, label, icon: I }) => (
                  <li key={id}>
                    <a
                      href={EDRIVERS_URL}
                      onClick={() => setOpen(false)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-brand-100 transition hover:bg-white/10"
                    >
                      <I size={16} />
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )}
      </ul>

      <button
        onClick={logout}
        className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-brand-100 hover:bg-white/10"
      >
        <LogOut size={18} />
        Log out
      </button>
    </nav>
  );

  return (
    <div className="min-h-screen bg-brand-50/40 lg:grid lg:grid-cols-[260px_1fr]">
      {/* Real-time notifications */}
      <Toasts />
      <ActiveRideDock tab={active.id} goTo={(id) => setQ({ tab: id })} />

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen lg:block">{nav}</aside>

      {/* Mobile drawer */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
        >
          <div className="h-full w-72" onClick={(e) => e.stopPropagation()}>
            {nav}
          </div>
        </div>
      )}

      {/* Main content */}
      <div>
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-100 bg-white/90 px-5 py-4 backdrop-blur">
          <button
            className="lg:hidden"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          <h1 className="text-lg font-extrabold">{active.label}</h1>
        </header>

        <main className="mx-auto max-w-5xl p-5">
          <Active />
        </main>
      </div>
    </div>
  );
}