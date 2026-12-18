



// // client/src/components/RideDetail.jsx : everything about one trip, in a dialog
// import { useEffect, useState } from "react";
// import { X } from "lucide-react";
// import { api } from "../api.js";
// import RideMap, { decodePolyline } from "./RideMap.jsx";
// import PartyCard from "./PartyCard.jsx";
// import { RideStatus, Stars, fmtDate, fmtTime, naira } from "./rideUi.jsx";

// const Section = ({ title, children }) => (
//   <section className="border-t border-slate-100 pt-4">
//     <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-brand-700">{title}</h3>
//     {children}
//   </section>
// );
// const Row = ({ label, children, strong }) =>
//   children === undefined || children === null || children === "" ? null : (
//     <div className="flex items-baseline justify-between gap-4 py-1 text-sm">
//       <span className="text-slate-500">{label}</span>
//       <span className={`text-right ${strong ? "text-lg font-extrabold text-brand-700" : "font-semibold text-slate-800"}`}>{children}</span>
//     </div>
//   );

// export default function RideDetail({ rideId, role, onClose }) {
//   const [ride, setRide] = useState(null);
//   const [err, setErr] = useState("");

//   useEffect(() => {
//     api(`/trips/${rideId}`).then((d) => setRide(d.ride)).catch((x) => setErr(x.message));
//     const esc = (e) => e.key === "Escape" && onClose();
//     window.addEventListener("keydown", esc);
//     return () => window.removeEventListener("keydown", esc);
//   }, [rideId]);

//   const isClient = role === "client";
//   const other = ride && (isClient ? ride.driver : ride.client);
//   const given = ride && (isClient ? { n: ride.driverRating, t: ride.driverReview } : { n: ride.clientRating, t: ride.clientReview });
//   const received = ride && (isClient ? { n: ride.clientRating, t: ride.clientReview } : { n: ride.driverRating, t: ride.driverReview });
//   const b = ride?.bookingFor;

//   return (
//     <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Trip details">
//       <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
//         <div className="mb-4 flex items-start justify-between gap-3">
//           <div>
//             <h2 className="text-xl font-extrabold text-slate-900">Trip details</h2>
//             {ride && <p className="text-sm text-slate-500">{fmtDate(ride.createdAt)} · {fmtTime(ride.createdAt)} · #{ride._id.slice(-6).toUpperCase()}</p>}
//           </div>
//           <div className="flex items-center gap-2">
//             {ride && <RideStatus status={ride.status} />}
//             <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
//           </div>
//         </div>

//         {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
//         {!ride && !err && <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />}

//         {ride && (
//           <div className="space-y-4">
//             <RideMap className="h-52" pickup={ride.pickupCoordinates} dest={ride.destinationCoordinates} path={ride.polyline ? decodePolyline(ride.polyline) : null} />

//             <Section title="Route">
//               <p className="flex gap-2 text-sm"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600" />{ride.pickupAddress}</p>
//               <p className="mt-1 flex gap-2 text-sm"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-red-500" />{ride.destinationAddress}</p>
//               <div className="mt-3">
//                 <Row label="Distance">{ride.distance} km</Row>
//                 <Row label="Estimated time">{ride.durationMin && `${ride.durationMin} min`}</Row>
//                 <Row label="Actual trip time">{ride.rideDuration != null && `${ride.rideDuration} min`}</Row>
//                 <Row label="Started">{ride.rideStartTime && `${fmtDate(ride.rideStartTime)}, ${fmtTime(ride.rideStartTime)}`}</Row>
//                 <Row label="Ended">{ride.rideEndTime && `${fmtDate(ride.rideEndTime)}, ${fmtTime(ride.rideEndTime)}`}</Row>
//                 <Row label="Service">{ride.serviceType === "airport" ? `Airport pickup · ${ride.airport?.name}` : "Ride"}</Row>
//                 <Row label="Ride type"><span className="capitalize">{ride.rideOption}</span></Row>
//                 <Row label="Passengers">{ride.passengerNum}</Row>
//               </div>
//             </Section>

//             <Section title="Fare and payment">
//               <Row label="Calculated fare">{naira(ride.calculatedPrice)}</Row>
//               <Row label="Preferred price">{ride.desiredPrice && naira(ride.desiredPrice)}</Row>
//               <Row label={ride.status === "completed" ? (isClient ? "You paid" : "You earned") : "Agreed fare"} strong>{ride.finalPrice && naira(ride.finalPrice)}</Row>
//               <Row label="Payment method"><span className="capitalize">{ride.paymentMethod}</span></Row>
//               <Row label="Payment status">{ride.status === "completed" && <span className="capitalize">{ride.paymentStatus === "awaiting" ? "Awaiting confirmation" : ride.paymentStatus}</span>}</Row>
//               <Row label="Voucher">{ride.voucherCode}</Row>
//             </Section>

//             {other && <Section title={isClient ? "Your driver" : "Your rider"}><PartyCard person={other} role={isClient ? "driver" : "client"} /></Section>}

//             {b?.isForSomeoneElse && (
//               <Section title="Booked for someone else">
//                 <div className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4">
//                   {b.picture && <img src={b.picture} alt="" className="h-14 w-14 rounded-full object-cover" />}
//                   <div className="text-sm">
//                     <p className="font-bold">{b.name} <span className="font-normal text-slate-500">({b.relationship})</span></p>
//                     <p><a href={`tel:${b.phoneNumber}`} className="text-brand-700">{b.phoneNumber}</a> · paid by {b.whoPays}</p>
//                   </div>
//                 </div>
//               </Section>
//             )}

//             {ride.status === "completed" && (
//               <Section title="Ratings">
//                 <Row label="You rated them"><Stars value={given.n} /></Row>
//                 {given.t && <p className="mb-2 text-sm italic text-slate-600">“{given.t}”</p>}
//                 <Row label="They rated you"><Stars value={received.n} /></Row>
//                 {received.t && <p className="text-sm italic text-slate-600">“{received.t}”</p>}
//               </Section>
//             )}

//             {ride.status === "cancelled" && (
//               <Section title="Cancellation">
//                 <Row label="Cancelled by"><span className="capitalize">{ride.cancelledBy}</span></Row>
//                 <Row label="Reason">{ride.cancellationReason}</Row>
//               </Section>
//             )}

//             {(ride.reports?.length > 0 || ride.sosEvents?.length > 0) && (
//               <Section title="Safety">
//                 <Row label="Reports filed">{ride.reports.length || null}</Row>
//                 <Row label="Emergency alerts">{ride.sosEvents.length || null}</Row>
//               </Section>
//             )}
//           </div>
//         )}
//       </div>
//     </div>
//   );
// }







// client/src/components/RideDetail.jsx : everything about one trip, in a dialog
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "../api.js";
import RideMap, { decodePolyline } from "./RideMap.jsx";
import PartyCard from "./PartyCard.jsx";
import StudentCard from "./StudentCard.jsx";
import { RideStatus, Stars, fmtDate, fmtTime, naira } from "./rideUi.jsx";

const Section = ({ title, children }) => (
  <section className="border-t border-slate-100 pt-4">
    <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-brand-700">{title}</h3>
    {children}
  </section>
);
const Row = ({ label, children, strong }) =>
  children === undefined || children === null || children === "" ? null : (
    <div className="flex items-baseline justify-between gap-4 py-1 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className={`text-right ${strong ? "text-lg font-extrabold text-brand-700" : "font-semibold text-slate-800"}`}>{children}</span>
    </div>
  );

export default function RideDetail({ rideId, role, onClose }) {
  const [ride, setRide] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/trips/${rideId}`).then((d) => setRide(d.ride)).catch((x) => setErr(x.message));
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [rideId]);

  const isClient = role === "client";
  const other = ride && (isClient ? ride.driver : ride.client);
  const given = ride && (isClient ? { n: ride.driverRating, t: ride.driverReview } : { n: ride.clientRating, t: ride.clientReview });
  const received = ride && (isClient ? { n: ride.clientRating, t: ride.clientReview } : { n: ride.driverRating, t: ride.driverReview });
  const b = ride?.bookingFor;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Trip details">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Trip details</h2>
            {ride && <p className="text-sm text-slate-500">{fmtDate(ride.createdAt)} · {fmtTime(ride.createdAt)} · #{ride._id.slice(-6).toUpperCase()}</p>}
          </div>
          <div className="flex items-center gap-2">
            {ride && <RideStatus status={ride.status} />}
            <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
          </div>
        </div>

        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        {!ride && !err && <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />}

        {ride && (
          <div className="space-y-4">
            <RideMap className="h-52" pickup={ride.pickupCoordinates} dest={ride.destinationCoordinates} path={ride.polyline ? decodePolyline(ride.polyline) : null} />

            <Section title="Route">
              <p className="flex gap-2 text-sm"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600" />{ride.pickupAddress}</p>
              <p className="mt-1 flex gap-2 text-sm"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-red-500" />{ride.destinationAddress}</p>
              <div className="mt-3">
                <Row label="Distance">{ride.distance} km</Row>
                <Row label="Estimated time">{ride.durationMin && `${ride.durationMin} min`}</Row>
                <Row label="Actual trip time">{ride.rideDuration != null && `${ride.rideDuration} min`}</Row>
                <Row label="Started">{ride.rideStartTime && `${fmtDate(ride.rideStartTime)}, ${fmtTime(ride.rideStartTime)}`}</Row>
                <Row label="Ended">{ride.rideEndTime && `${fmtDate(ride.rideEndTime)}, ${fmtTime(ride.rideEndTime)}`}</Row>
                <Row label="Service">{ride.serviceType === "airport" ? `Airport pickup · ${ride.airport?.name}` : ride.isStudent ? "Student ride" : "Ride"}</Row>
                <Row label="Ride type"><span className="capitalize">{ride.rideOption}</span></Row>
                <Row label="Passengers">{ride.passengerNum}</Row>
              </div>
            </Section>

            <Section title="Fare and payment">
              {ride.isStudent && <Row label="Normal fare"><span className="text-slate-400 line-through">{naira(ride.normalPrice)}</span></Row>}
              {ride.isStudent && <Row label={`Student discount (${ride.student?.discountPct}%)`}>{`−${naira(ride.student?.discountAmount)}`}</Row>}
              <Row label={ride.isStudent ? "Student fare" : "Calculated fare"}>{naira(ride.calculatedPrice)}</Row>
              <Row label="Preferred price">{ride.desiredPrice && naira(ride.desiredPrice)}</Row>
              <Row label={ride.status === "completed" ? (isClient ? "You paid" : "You earned") : "Agreed fare"} strong>{ride.finalPrice && naira(ride.finalPrice)}</Row>
              <Row label="Payment method"><span className="capitalize">{ride.paymentMethod}</span></Row>
              <Row label="Payment status">{ride.status === "completed" && <span className="capitalize">{ride.paymentStatus === "awaiting" ? "Awaiting confirmation" : ride.paymentStatus}</span>}</Row>
              <Row label="Voucher">{ride.voucherCode}</Row>
            </Section>

            {other && <Section title={isClient ? "Your driver" : "Your rider"}><PartyCard person={other} role={isClient ? "driver" : "client"} /></Section>}

            {!isClient && ride.isStudent && ride.student && <Section title="Student details"><StudentCard student={ride.student} /></Section>}

            {b?.isForSomeoneElse && (
              <Section title="Booked for someone else">
                <div className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4">
                  {b.picture && <img src={b.picture} alt="" className="h-14 w-14 rounded-full object-cover" />}
                  <div className="text-sm">
                    <p className="font-bold">{b.name} <span className="font-normal text-slate-500">({b.relationship})</span></p>
                    <p><a href={`tel:${b.phoneNumber}`} className="text-brand-700">{b.phoneNumber}</a> · paid by {b.whoPays}</p>
                  </div>
                </div>
              </Section>
            )}

            {ride.status === "completed" && (
              <Section title="Ratings">
                <Row label="You rated them"><Stars value={given.n} /></Row>
                {given.t && <p className="mb-2 text-sm italic text-slate-600">“{given.t}”</p>}
                <Row label="They rated you"><Stars value={received.n} /></Row>
                {received.t && <p className="text-sm italic text-slate-600">“{received.t}”</p>}
              </Section>
            )}

            {ride.status === "cancelled" && (
              <Section title="Cancellation">
                <Row label="Cancelled by"><span className="capitalize">{ride.cancelledBy}</span></Row>
                <Row label="Reason">{ride.cancellationReason}</Row>
              </Section>
            )}

            {(ride.reports?.length > 0 || ride.sosEvents?.length > 0) && (
              <Section title="Safety">
                <Row label="Reports filed">{ride.reports.length || null}</Row>
                <Row label="Emergency alerts">{ride.sosEvents.length || null}</Row>
              </Section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}