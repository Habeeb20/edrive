// // client/src/components/PartyCard.jsx : full profile of the other person in a ride (rider for drivers, driver for riders)
// import { BadgeCheck, Calendar, Car, Languages, MapPin, Phone, ScanFace, Star, UserRound } from "lucide-react";
// import { ZoomPhoto } from "./PhotoViewer.jsx";

// /** Accepts either the socket payload (name, picture, rating...) or a populated User document. */
// const normalise = (u = {}) => ({
//   name: u.name || [u.firstName, u.lastName].filter(Boolean).join(" ") || "Unknown",
//   picture: u.picture || u.profilePicture,
//   phone: u.phone || u.phoneNumber,
//   rating: u.rating ?? u.ratings,
//   trips: u.completedTrips ?? 0,
//   since: u.memberSince || u.createdAt,
//   face: u.livenessVerified,
//   gender: u.gender,
//   place: [u.location?.city, u.location?.state].filter(Boolean).join(", "),
//   car: u.carDetails,
//   vehicleType: u.vehicleType,
//   gear: u.gearType,
//   years: u.YOE,
//   languages: u.languageSpoken,
//   verified: u.verified,
// });

// const Badge = ({ icon: Icon, children, tone = "bg-white text-slate-600" }) => (
//   <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}><Icon size={12} />{children}</span>
// );

// const Info = ({ icon: Icon, label, children }) =>
//   children ? (
//     <div className="min-w-0">
//       <dt className="flex items-center gap-1 text-xs text-slate-500"><Icon size={12} />{label}</dt>
//       <dd className="truncate font-semibold text-slate-800">{children}</dd>
//     </div>
//   ) : null;

// /** `compact` keeps the header, phone and vehicle only (used beside the live ride). */
// export default function PartyCard({ person, role, compact = false }) {
//   const p = normalise(person);
//   const isDriver = role === "driver";
//   const since = p.since ? new Date(p.since).toLocaleDateString("en-NG", { month: "short", year: "numeric" }) : null;
//   const car = p.car ? [p.car.make, p.car.model, p.car.color].filter(Boolean).join(" ") : "";

//   return (
//     <div className="rounded-2xl bg-brand-50/70 p-4">
//       <div className="flex items-center gap-4">
//         <ZoomPhoto
//           src={p.picture} alt={p.name} caption={p.name}
//           className={`${compact ? "h-14 w-14" : "h-20 w-20"} shrink-0 rounded-full bg-brand-100 text-xl font-extrabold text-brand-700 ring-2 ring-white`}
//         >
//           {p.name[0]}
//         </ZoomPhoto>

//         <div className="min-w-0">
//           <p className="truncate text-lg font-extrabold text-slate-900">{p.name}</p>
//           <p className="flex items-center gap-1 text-sm text-slate-600">
//             <Star size={14} className="fill-amber-400 text-amber-400" />
//             {p.rating ? Number(p.rating).toFixed(1) : "New"} · {p.trips} trip{p.trips === 1 ? "" : "s"}
//           </p>
//           <div className="mt-1.5 flex flex-wrap gap-1.5">
//             {p.face && <Badge icon={ScanFace} tone="bg-brand-100 text-brand-700">Face verified</Badge>}
//             {isDriver && p.verified && <Badge icon={BadgeCheck} tone="bg-brand-100 text-brand-700">Verified driver</Badge>}
//             {!compact && since && <Badge icon={Calendar}>Since {since}</Badge>}
//           </div>
//         </div>
//       </div>

//       <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
//         <Info icon={Phone} label="Phone">{p.phone && <a href={`tel:${p.phone}`} className="text-brand-700">{p.phone}</a>}</Info>
//         {isDriver && <Info icon={Car} label="Vehicle">{car}</Info>}
//         {isDriver && <Info icon={Car} label="Plate number">{p.car?.plate}</Info>}
//         {!compact && (
//           <>
//             <Info icon={UserRound} label="Gender"><span className="capitalize">{p.gender}</span></Info>
//             <Info icon={MapPin} label="Based in">{p.place}</Info>
//             {isDriver && (
//               <>
//                 <Info icon={Car} label="Vehicle type"><span className="capitalize">{p.vehicleType}</span></Info>
//                 <Info icon={Car} label="Gearbox"><span className="capitalize">{p.gear}</span></Info>
//                 <Info icon={Calendar} label="Experience">{p.years && `${p.years} yrs`}</Info>
//                 <Info icon={Languages} label="Languages">{p.languages}</Info>
//               </>
//             )}
//           </>
//         )}
//       </dl>
//     </div>
//   );
// }



// client/src/components/PartyCard.jsx : full profile of the other person in a ride or rental
// role = "driver" (vehicle + driving profile), "client" (rider) or "owner" (truck owner / agent)
import { Award, BadgeCheck, Building2, Calendar, Car, Cog, Compass, Languages, MailCheck, MapPin, Phone, Plane, Route, ScanFace, Star, UserRound } from "lucide-react";
import { ZoomPhoto } from "./PhotoViewer.jsx";

/** Accepts either the socket payload (name, picture, rating...) or a populated User document. */
const normalise = (u = {}) => ({
  name: u.name || [u.firstName, u.lastName].filter(Boolean).join(" ") || "Unknown",
  picture: u.picture || u.profilePicture,
  phone: u.phone || u.phoneNumber,
  rating: u.rating ?? u.ratings,
  trips: u.completedTrips ?? 0,
  since: u.memberSince || u.createdAt,
  face: u.livenessVerified,
  emailOk: u.emailVerified,
  verified: u.verified,
  gender: u.gender,
  place: [u.location?.city, u.location?.state].filter(Boolean).join(", "),
  // driver
  car: u.carDetails,
  vehicleType: u.vehicleType,
  gear: u.gearType,
  years: u.YOE,
  languages: u.languageSpoken,
  current: u.currentLocation,
  interstate: u.interstate,
  achan: u.isACHAN,
  roles: u.driverRoles || [],
  rideTypes: u.rideTypeRequest?.approvedTypes || [],
  bases: u.airportBase || [],
  // agent / owner
  company: u.companyName,
  region: u.agentRegion,
});

const Badge = ({ icon: Icon, children, tone = "bg-white text-slate-600" }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}><Icon size={12} />{children}</span>
);
const GOOD = "bg-brand-100 text-brand-700";

const Info = ({ icon: Icon, label, children }) =>
  children ? (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-xs text-slate-500"><Icon size={12} />{label}</dt>
      <dd className="truncate font-semibold text-slate-800">{children}</dd>
    </div>
  ) : null;

const Section = ({ title, children }) => (
  <div className="mt-4 border-t border-brand-100 pt-3">
    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-700">{title}</p>
    {children}
  </div>
);
const Grid = ({ children }) => <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">{children}</dl>;
const Chips = ({ items, tone = "bg-white text-slate-700" }) => (
  <div className="flex flex-wrap gap-1.5">{items.map((x) => <span key={x} className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>{x}</span>)}</div>
);

/** `compact` keeps the header, phone and vehicle only (used beside the live ride). */
export default function PartyCard({ person, role, compact = false }) {
  const p = normalise(person);
  const isDriver = role === "driver";
  const since = p.since ? new Date(p.since).toLocaleDateString("en-NG", { month: "short", year: "numeric" }) : null;
  const car = p.car ? [p.car.make, p.car.model, p.car.color].filter(Boolean).join(" ") : "";

  return (
    <div className="rounded-2xl bg-brand-50/70 p-4">
      {/* Header: photo (click to enlarge), name, rating, trust badges */}
      <div className="flex items-center gap-4">
        <ZoomPhoto
          src={p.picture} alt={p.name} caption={p.name}
          className={`${compact ? "h-14 w-14" : "h-20 w-20"} shrink-0 rounded-full bg-brand-100 text-xl font-extrabold text-brand-700 ring-2 ring-white`}
        >
          {p.name[0]}
        </ZoomPhoto>

        <div className="min-w-0">
          <p className="truncate text-lg font-extrabold text-slate-900">{p.name}</p>
          <p className="flex items-center gap-1 text-sm text-slate-600">
            <Star size={14} className="fill-amber-400 text-amber-400" />
            {p.rating ? Number(p.rating).toFixed(1) : "New"} · {p.trips} completed trip{p.trips === 1 ? "" : "s"}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {p.face && <Badge icon={ScanFace} tone={GOOD}>Face verified</Badge>}
            {p.emailOk && !compact && <Badge icon={MailCheck} tone={GOOD}>Email verified</Badge>}
            {isDriver && p.verified && <Badge icon={BadgeCheck} tone={GOOD}>Verified driver</Badge>}
            {isDriver && p.achan && !compact && <Badge icon={Award} tone="bg-amber-50 text-amber-700">ACHAN member</Badge>}
          </div>
        </div>
      </div>

      {compact ? (
        <div className="mt-4">
          <Grid>
            <Info icon={Phone} label="Phone">{p.phone && <a href={`tel:${p.phone}`} className="text-brand-700">{p.phone}</a>}</Info>
            {isDriver && <Info icon={Car} label="Vehicle">{car}</Info>}
            {isDriver && <Info icon={Car} label="Plate number">{p.car?.plate}</Info>}
          </Grid>
        </div>
      ) : (
        <>
          <Section title="About">
            <Grid>
              <Info icon={Phone} label="Phone">{p.phone && <a href={`tel:${p.phone}`} className="text-brand-700">{p.phone}</a>}</Info>
              <Info icon={UserRound} label="Gender"><span className="capitalize">{p.gender}</span></Info>
              <Info icon={MapPin} label="Based in">{p.place}</Info>
              <Info icon={Calendar} label="Member since">{since}</Info>
              {role === "owner" && <Info icon={Building2} label="Company">{p.company}</Info>}
              {role === "owner" && <Info icon={Compass} label="Region covered">{p.region}</Info>}
            </Grid>
          </Section>

          {isDriver && (
            <>
              <Section title="Vehicle">
                <Grid>
                  <Info icon={Car} label="Vehicle">{car}</Info>
                  <Info icon={Car} label="Plate number">{p.car?.plate}</Info>
                  <Info icon={Car} label="Vehicle type"><span className="capitalize">{p.vehicleType}</span></Info>
                  <Info icon={Cog} label="Gearbox"><span className="capitalize">{p.gear}</span></Info>
                </Grid>
              </Section>

              <Section title="Driving profile">
                <Grid>
                  <Info icon={Calendar} label="Experience">{p.years && `${p.years} yrs`}</Info>
                  <Info icon={Languages} label="Languages">{p.languages}</Info>
                  <Info icon={Compass} label="Currently in">{p.current}</Info>
                  <Info icon={Route} label="Interstate trips">{p.interstate === undefined ? null : p.interstate ? "Yes" : "No"}</Info>
                </Grid>
              </Section>

              {(p.roles.length > 0 || p.rideTypes.length > 0 || p.bases.length > 0) && (
                <Section title="Services">
                  <div className="space-y-2">
                    {p.roles.length > 0 && <Chips items={p.roles} tone="bg-brand-100 text-brand-700" />}
                    {p.rideTypes.length > 0 && <div className="flex items-center gap-2 text-xs text-slate-500">Ride types<Chips items={p.rideTypes} /></div>}
                    {p.bases.length > 0 && <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500"><Plane size={12} />Airport bases<Chips items={p.bases} tone="bg-sky-50 text-sky-700" /></div>}
                  </div>
                </Section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}