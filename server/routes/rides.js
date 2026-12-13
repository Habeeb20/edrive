// // server/routes/rides.js : REST = source of truth. Sockets only broadcast what happens here.
// import { Router } from "express";
// import Ride from "../models/Ride.js";
// import User from "../models/User.js";
// import { Message } from "../models/Misc.js";
// import { protect, allow, upload, requireLiveness } from "../middleware/index.js";
// import { uploadToCloudinary } from "../config/index.js";
// import { getQuote } from "../services/geo.js";
// import { priceBounds, haversine } from "../services/fare.js";
// import { notify } from "../services/notify.js";
// import {
//   dispatchRide,
//   closeRequest,
//   emitUser,
//   emitRoom,
//   cacheRide,
//   dropRide,
//   online,
// } from "../socket/index.js";

// const r = Router();
// r.use(protect);

// const ACTIVE = ["pending", "negotiating", "assigned", "in_progress"];

// // ─── Helpers ────────────────────────────────────────────────────────────────

// const err = (status, message) => Object.assign(new Error(message), { status });

// const wrap = (fn) => async (req, res) => {
//   try {
//     await fn(req, res);
//   } catch (e) {
//     res.status(e.status || 400).json({ message: e.message });
//   }
// };

// const same = (a, b) => String(a) === String(b);

// const load = async (req, { as, statuses } = {}) => {
//   const ride = await Ride.findById(req.params.id);
//   if (!ride) throw err(404, "Ride not found");
//   if (as && !same(ride[as], req.user._id)) throw err(403, "Not your ride");
//   if (statuses && !statuses.includes(ride.status)) throw err(409, `Ride is ${ride.status}`);
//   return ride;
// };

// // Emit an event to both the client and the driver (if assigned)
// const both = (ride, ev, extra = {}) =>
//   [ride.client, ride.driver]
//     .filter(Boolean)
//     .forEach((id) => emitUser(id, ev, { rideId: ride.id, ...extra }));

// const POP = [
//   { path: "client", select: "firstName lastName profilePicture ratings phoneNumber" },
//   {
//     path: "driver",
//     select: "firstName lastName profilePicture ratings phoneNumber carDetails vehicleType",
//   },
//   {
//     path: "driverInteractions.driverId",
//     select: "firstName lastName profilePicture ratings carDetails vehicleType",
//   },
// ];

// // ─── Create ─────────────────────────────────────────────────────────────────

// r.post(
//   "/",
//   allow("client"),
//   requireLiveness,
//   upload.single("picture"),
//   wrap(async (req, res) => {
//     const b = req.body;

//     if (await Ride.exists({ client: req.user._id, status: { $in: ACTIVE } })) {
//       throw err(409, "You already have an active ride");
//     }

//     // Price is ALWAYS recomputed server-side (cached, no extra Google call)
//     const q = await getQuote(
//       { lat: +b.pickupLat, lng: +b.pickupLng },
//       { lat: +b.destLat, lng: +b.destLng }
//     );

//     const desired = b.desiredPrice ? +b.desiredPrice : undefined;
//     if (desired !== undefined && (desired < q.min || desired > q.max)) {
//       throw err(400, `Preferred price must be between ₦${q.min} and ₦${q.max}`);
//     }

//     const other = b.forSomeoneElse === "true";
//     if (other && !(b.bookingName && b.bookingPhone && b.bookingRelationship && b.whoPays)) {
//       throw err(
//         400,
//         "Name, phone, relationship and who pays are required when booking for someone else"
//       );
//     }

//     const picture = req.file
//       ? await uploadToCloudinary(req.file.buffer, "edrive/booking")
//       : undefined;

//     const ride = await Ride.create({
//       client: req.user._id,
//       pickupAddress: b.pickupAddress,
//       destinationAddress: b.destinationAddress,
//       pickupCoordinates: { lat: +b.pickupLat, lng: +b.pickupLng },
//       destinationCoordinates: { lat: +b.destLat, lng: +b.destLng },
//       calculatedPrice: q.fare,
//       desiredPrice: desired,
//       distance: q.distanceKm,
//       durationMin: q.durationMin,
//       polyline: q.polyline,
//       passengerNum: +b.passengerNum || 1,
//       rideOption: b.rideOption,
//       paymentMethod: b.paymentMethod,
//       bookingFor: other
//         ? {
//             isForSomeoneElse: true,
//             name: b.bookingName,
//             phoneNumber: b.bookingPhone,
//             relationship: b.bookingRelationship,
//             whoPays: b.whoPays,
//             picture,
//           }
//         : undefined,
//     });
// const dispatch = dispatchRide(ride, req.user);
// res.status(201).json({ ride, dispatch, driversNotified: dispatch.notified });
//     // res.status(201).json({ ride, driversNotified: dispatchRide(ride, req.user) });
//   })
// );

// // ─── Read ───────────────────────────────────────────────────────────────────

// r.get(
//   "/active",
//   wrap(async (req, res) => {
//     const key = req.user.role === "driver" ? "driver" : "client";
//     res.json({ ride: await Ride.findOne({ [key]: req.user._id, status: { $in: ACTIVE } }) });
//   })
// );

// r.get(
//   "/:id",
//   wrap(async (req, res) => {
//     const ride = await Ride.findById(req.params.id).populate(POP);
//     if (!ride) throw err(404, "Ride not found");

//     const ok =
//       [ride.client?._id, ride.driver?._id].some((x) => same(x, req.user._id)) ||
//       req.user.role === "admin" ||
//       (req.user.role === "driver" && ["pending", "negotiating"].includes(ride.status));
//     if (!ok) throw err(403, "Not allowed");

//     res.json({ ride });
//   })
// );

// r.get(
//   "/:id/messages",
//   wrap(async (req, res) => {
//     const ride = await load(req);
//     if (![ride.client, ride.driver].some((x) => same(x, req.user._id))) {
//       throw err(403, "Not allowed");
//     }
//     res.json({ messages: await Message.find({ ride: ride._id }).sort("createdAt") });
//   })
// );

// // ─── Driver responds / client approves or declines ──────────────────────────

// r.post(
//   "/:id/respond",
//   allow("driver"),
//   requireLiveness,
//   wrap(async (req, res) => {
//     if (!online.has(String(req.user._id))) throw err(403, "Go online to respond to rides");

//     const ride = await load(req, { statuses: ["pending", "negotiating"] });
//     const { action, offeredPrice, message } = req.body;
//     if (!["accepted", "negotiated", "rejected"].includes(action)) {
//       throw err(400, "action must be accepted, negotiated or rejected");
//     }

//     const { min, max } = priceBounds(ride.calculatedPrice);
//     if (action === "negotiated" && !(+offeredPrice >= min && +offeredPrice <= max)) {
//       throw err(400, `Offer must be between ₦${min} and ₦${max}`);
//     }

//     const entry = {
//       driverId: req.user._id,
//       action,
//       offeredPrice: action === "negotiated" ? +offeredPrice : undefined,
//       message,
//       clientResponse: "pending",
//       timestamp: new Date(),
//     };
//     const i = ride.driverInteractions.findIndex((x) => same(x.driverId, req.user._id));
//     if (i >= 0) Object.assign(ride.driverInteractions[i], entry);
//     else ride.driverInteractions.push(entry);

//     if (action === "negotiated") ride.status = "negotiating";
//     await ride.save();

//     emitUser(ride.client, "ride:driver_response", {
//       rideId: ride.id,
//       driverId: req.user.id,
//       action,
//       offeredPrice: entry.offeredPrice,
//     });

//     if (action !== "rejected") {
//       notify(
//         ride.client,
//         "ride_offer",
//         action === "accepted" ? "A driver accepted" : "A driver sent an offer",
//         `${req.user.firstName} ${
//           action === "accepted" ? "can take your ride" : `offered ₦${offeredPrice}`
//         }`,
//         { rideId: ride.id }
//       );
//     }

//     res.json({ message: "Response sent" });
//   })
// );

// r.post(
//   "/:id/approve",
//   allow("client"),
//   wrap(async (req, res) => {
//     const ride = await load(req, { as: "client", statuses: ["pending", "negotiating"] });

//     const it = ride.driverInteractions.find(
//       (x) => same(x.driverId, req.body.driverId) && x.action !== "rejected"
//     );
//     if (!it) throw err(400, "That driver has not accepted or sent an offer");

//     const price =
//       it.action === "negotiated" ? it.offeredPrice : ride.desiredPrice || ride.calculatedPrice;

//     const done = await Ride.findOneAndUpdate(
//       { _id: ride._id, status: { $in: ["pending", "negotiating"] } },
//       {
//         status: "assigned",
//         driver: it.driverId,
//         finalPrice: price,
//         "driverInteractions.$[m].clientResponse": "accepted",
//       },
//       { new: true, arrayFilters: [{ "m.driverId": it.driverId }] }
//     );
//     if (!done) throw err(409, "Ride was already assigned");

//     await Ride.updateOne(
//       { _id: ride._id },
//       { $set: { "driverInteractions.$[o].clientResponse": "declined" } },
//       { arrayFilters: [{ "o.driverId": { $ne: it.driverId } }] }
//     );

//     cacheRide(done);
//     closeRequest(ride.id, it.driverId, ride.client);

//     emitUser(it.driverId, "ride:assigned", { rideId: ride.id });
//     emitUser(ride.client, "ride:assigned", { rideId: ride.id });
//     notify(it.driverId, "ride_assigned", "You got the ride", `Fare: ₦${price}`, {
//       rideId: ride.id,
//     });

//     res.json({ ride: done });
//   })
// );

// r.post(
//   "/:id/decline",
//   allow("client"),
//   wrap(async (req, res) => {
//     const ride = await load(req, { as: "client", statuses: ["pending", "negotiating"] });

//     await Ride.updateOne(
//       { _id: ride._id, "driverInteractions.driverId": req.body.driverId },
//       { $set: { "driverInteractions.$.clientResponse": "declined" } }
//     );

//     emitUser(req.body.driverId, "ride:offer_declined", { rideId: ride.id });
//     res.json({ message: "Declined" });
//   })
// );

// // ─── Trip lifecycle ─────────────────────────────────────────────────────────

// r.post(
//   "/:id/start",
//   allow("driver"),
//   wrap(async (req, res) => {
//     const ride = await load(req, { as: "driver", statuses: ["assigned"] });

//     const loc = online.get(String(req.user._id));
//     if (!loc || haversine(loc, ride.pickupCoordinates) > 500) {
//       throw err(400, "Get within 500 m of the pickup point to start the ride");
//     }

//     ride.status = "in_progress";
//     ride.rideStartTime = new Date();
//     await ride.save();
//     cacheRide(ride);

//     both(ride, "ride:started");
//     notify(
//       ride.client,
//       "ride_started",
//       "Ride started",
//       "Enjoy your trip. Cancellation is no longer possible.",
//       { rideId: ride.id }
//     );

//     res.json({ ride });
//   })
// );

// r.post(
//   "/:id/end",
//   allow("driver"),
//   wrap(async (req, res) => {
//     const ride = await load(req, { as: "driver", statuses: ["in_progress"] });

//     ride.status = "completed";
//     ride.rideEndTime = new Date();
//     ride.rideDuration = Math.round((ride.rideEndTime - ride.rideStartTime) / 60000);
//     ride.paymentStatus = "awaiting";
//     await ride.save();
//     dropRide(ride.id);

//     both(ride, "ride:completed", { amount: ride.finalPrice, method: ride.paymentMethod });
//     notify(
//       ride.client,
//       "payment_due",
//       "Trip finished",
//       `Pay ₦${ride.finalPrice} by ${ride.paymentMethod}`,
//       { rideId: ride.id }
//     );

//     res.json({ ride });
//   })
// );

// // Voucher redemption: plug your voucher service in here before marking paid
// // (voucherCode / voucherRedemption fields exist on the model)
// r.post(
//   "/:id/confirm-payment",
//   allow("driver"),
//   wrap(async (req, res) => {
//     const ride = await load(req, { as: "driver", statuses: ["completed"] });

//     ride.paymentStatus = "paid";
//     await ride.save();

//     both(ride, "ride:payment", { status: "paid" });
//     res.json({ ride });
//   })
// );

// r.post(
//   "/:id/cancel",
//   wrap(async (req, res) => {
//     // Impossible once in_progress
//     const ride = await load(req, { statuses: ["pending", "negotiating", "assigned"] });

//     const who = same(ride.client, req.user._id)
//       ? "client"
//       : same(ride.driver, req.user._id)
//         ? "driver"
//         : null;
//     if (!who) throw err(403, "Not your ride");

//     ride.status = "cancelled";
//     ride.cancelledBy = who;
//     ride.cancellationReason = req.body.reason;
//     await ride.save();
//     dropRide(ride.id);

//     emitRoom(ride.id, "ride:cancelled", { rideId: ride.id });
//     both(ride, "ride:cancelled", { by: who });

//     const peer = who === "client" ? ride.driver : ride.client;
//     if (peer) {
//       notify(peer, "ride_cancelled", "Ride cancelled", `The ${who} cancelled the ride.`, {
//         rideId: ride.id,
//       });
//     }

//     res.json({ ride });
//   })
// );

// // ─── Feedback & safety ──────────────────────────────────────────────────────

// r.post(
//   "/:id/rate",
//   wrap(async (req, res) => {
//     const ride = await load(req, { statuses: ["completed"] });

//     const n = +req.body.rating;
//     if (!(n >= 1 && n <= 5)) throw err(400, "rating must be 1-5");

//     const isClient = same(ride.client, req.user._id);
//     if (isClient) {
//       ride.driverRating = n;
//       ride.driverReview = req.body.review;
//     } else if (same(ride.driver, req.user._id)) {
//       ride.clientRating = n;
//       ride.clientReview = req.body.review;
//     } else {
//       throw err(403, "Not your ride");
//     }
//     await ride.save();

//     // Recompute the rated person's average
//     const target = isClient ? ride.driver : ride.client;
//     const field = isClient ? "driverRating" : "clientRating";
//     const key = isClient ? "driver" : "client";

//     const [a] = await Ride.aggregate([
//       { $match: { [key]: target, [field]: { $exists: true } } },
//       { $group: { _id: null, avg: { $avg: `$${field}` } } },
//     ]);
//     await User.findByIdAndUpdate(target, { ratings: +a.avg.toFixed(2) });

//     res.json({ message: "Thanks for rating" });
//   })
// );

// r.post(
//   "/:id/report",
//   wrap(async (req, res) => {
//     const ride = await load(req);

//     const isClient = same(ride.client, req.user._id);
//     if (!isClient && !same(ride.driver, req.user._id)) throw err(403, "Not your ride");
//     if (!req.body.reason) throw err(400, "reason is required");

//     ride.reports.push({
//       reportedBy: req.user._id,
//       reportType: isClient ? "driver" : "client",
//       reason: req.body.reason,
//       details: req.body.details,
//     });
//     await ride.save();

//     res.status(201).json({ message: "Report submitted" });
//   })
// );

// r.post(
//   "/:id/sos",
//   wrap(async (req, res) => {
//     const ride = await load(req, { statuses: ["assigned", "in_progress"] });
//     if (![ride.client, ride.driver].some((x) => same(x, req.user._id))) {
//       throw err(403, "Not your ride");
//     }

//     ride.sosEvents.push({ by: req.user._id, lat: req.body.lat, lng: req.body.lng });
//     await ride.save();

//     const peer = same(ride.client, req.user._id) ? ride.driver : ride.client;
//     const ev = {
//       rideId: ride.id,
//       by: req.user.id,
//       name: req.user.firstName,
//       lat: req.body.lat,
//       lng: req.body.lng,
//     };

//     emitUser(peer, "ride:sos", ev);
//     notify(peer, "sos", "Emergency alert", `${req.user.firstName} pressed the emergency button.`, ev);

//     const admins = await User.find({ role: "admin" }).select("_id");
//     admins.forEach((a) => {
//       emitUser(a._id, "ride:sos", ev);
//       notify(a._id, "sos", "SOS", `${req.user.firstName} needs help on ride ${ride.id}`, ev);
//     });

//     res.json({ message: "Emergency alert sent" });
//   })
// );

// export default r;












// server/routes/rides.js : REST is the source of truth; sockets only broadcast what happens here.
// Handles normal rides AND airport pickups (serviceType = "airport").
import { Router } from "express";
import Ride from "../models/Ride.js";
import User from "../models/User.js";
import { Message } from "../models/Misc.js";
import { protect, allow, upload, requireLiveness } from "../middleware/index.js";
import { uploadToCloudinary } from "../config/index.js";
import { getQuote } from "../services/geo.js";
import { airportLocation } from "../services/airport.js";
import { priceBounds, haversine } from "../services/fare.js";
import { notify } from "../services/notify.js";
import { dispatchRide, closeRequest, emitUser, emitRoom, cacheRide, dropRide, online } from "../socket/index.js";

const router = Router();
router.use(protect);

const ACTIVE = ["pending", "negotiating", "assigned", "in_progress"];
const PROFILE =
  "firstName lastName profilePicture ratings phoneNumber gender location createdAt completedTrips " +
  "livenessVerified verified carDetails vehicleType gearType YOE languageSpoken";
const POP = [
  { path: "client", select: PROFILE },
  { path: "driver", select: PROFILE },
  { path: "driverInteractions.driverId", select: PROFILE },
];

const err = (status, message) => Object.assign(new Error(message), { status });
const same = (a, b) => String(a) === String(b);
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
};
const load = async (req, { as, statuses } = {}) => {
  const ride = await Ride.findById(req.params.id);
  if (!ride) throw err(404, "Ride not found");
  if (as && !same(ride[as], req.user._id)) throw err(403, "Not your ride");
  if (statuses && !statuses.includes(ride.status)) throw err(409, `Ride is ${ride.status}`);
  return ride;
};
const toBoth = (ride, event, extra = {}) =>
  [ride.client, ride.driver].filter(Boolean).forEach((id) => emitUser(id, event, { rideId: ride.id, ...extra }));

/* ------------------------------ book a ride ------------------------------ */
router.post("/", allow("client"), requireLiveness, upload.single("picture"), wrap(async (req, res) => {
  const b = req.body;
  if (await Ride.exists({ client: req.user._id, status: { $in: ACTIVE } })) throw err(409, "You already have an active ride");

  // Airport pickup: the server validates the airport and resolves the pickup point itself (cached), so it cannot be tampered with.
  const airport = b.serviceType === "airport" ? await airportLocation(b.airportState, b.airportName) : null;
  const from = airport ? { lat: airport.lat, lng: airport.lng } : { lat: Number(b.pickupLat), lng: Number(b.pickupLng) };
  const to = { lat: Number(b.destLat), lng: Number(b.destLng) };

  const q = await getQuote(from, to); // fare is ALWAYS recomputed server-side (cached, no extra Google call)
  const desired = b.desiredPrice ? Number(b.desiredPrice) : undefined;
  if (desired !== undefined && (desired < q.min || desired > q.max)) throw err(400, `Preferred price must be between ₦${q.min} and ₦${q.max}`);

  const other = b.forSomeoneElse === "true";
  if (other && !(b.bookingName && b.bookingPhone && b.bookingRelationship && b.whoPays)) {
    throw err(400, "Name, phone, relationship and who pays are required when booking for someone else");
  }
  const picture = req.file ? await uploadToCloudinary(req.file.buffer, "edrive/booking") : undefined;

  const ride = await Ride.create({
    client: req.user._id,
    serviceType: airport ? "airport" : "ride",
    airport: airport ? { state: airport.state, stateLabel: airport.stateLabel, name: airport.name } : undefined,
    pickupAddress: airport ? airport.address : b.pickupAddress,
    destinationAddress: b.destinationAddress,
    pickupCoordinates: from,
    destinationCoordinates: to,
    calculatedPrice: q.fare, desiredPrice: desired, distance: q.distanceKm, durationMin: q.durationMin, polyline: q.polyline,
    passengerNum: Number(b.passengerNum) || 1, rideOption: b.rideOption, paymentMethod: b.paymentMethod,
    bookingFor: other ? { isForSomeoneElse: true, name: b.bookingName, phoneNumber: b.bookingPhone, relationship: b.bookingRelationship, whoPays: b.whoPays, picture } : undefined,
  });

  const dispatch = dispatchRide(ride, req.user);
  notify(req.user._id, "ride_booked", airport ? "Airport pickup requested" : "Ride requested", "We are finding you a driver.", { rideId: ride.id });
  res.status(201).json({ ride, dispatch, driversNotified: dispatch.notified });
}));

/* ------------------------------- read ------------------------------------ */
router.get("/active", wrap(async (req, res) => {
  const key = req.user.role === "driver" ? "driver" : "client";
  res.json({ ride: await Ride.findOne({ [key]: req.user._id, status: { $in: ACTIVE } }) });
}));

router.get("/:id", wrap(async (req, res) => {
  const ride = await Ride.findById(req.params.id).populate(POP);
  if (!ride) throw err(404, "Ride not found");
  const involved = [ride.client?._id, ride.driver?._id].some((x) => same(x, req.user._id));
  const open = req.user.role === "driver" && ["pending", "negotiating"].includes(ride.status);
  if (!involved && !open && req.user.role !== "admin") throw err(403, "Not allowed");
  res.json({ ride });
}));

router.get("/:id/messages", wrap(async (req, res) => {
  const ride = await load(req);
  if (![ride.client, ride.driver].some((x) => same(x, req.user._id))) throw err(403, "Not allowed");
  res.json({ messages: await Message.find({ ride: ride._id }).sort("createdAt") });
}));

/* ---------------------- driver responds, client approves ---------------------- */
router.post("/:id/respond", allow("driver"), requireLiveness, wrap(async (req, res) => {
  if (!online.has(String(req.user._id))) throw err(403, "Go online to respond to rides");
  const ride = await load(req, { statuses: ["pending", "negotiating"] });
  if (ride.serviceType === "airport" && !req.user.driverRoles?.includes("airport")) throw err(403, "Add the Airport role to your profile to take airport pickups");

  const { action, offeredPrice, message } = req.body;
  if (!["accepted", "negotiated", "rejected"].includes(action)) throw err(400, "action must be accepted, negotiated or rejected");
  const { min, max } = priceBounds(ride.calculatedPrice);
  if (action === "negotiated" && !(Number(offeredPrice) >= min && Number(offeredPrice) <= max)) throw err(400, `Offer must be between ₦${min} and ₦${max}`);

  const entry = {
    driverId: req.user._id, action, message, clientResponse: "pending", timestamp: new Date(),
    offeredPrice: action === "negotiated" ? Number(offeredPrice) : undefined,
  };
  const i = ride.driverInteractions.findIndex((x) => same(x.driverId, req.user._id));
  if (i >= 0) Object.assign(ride.driverInteractions[i], entry); else ride.driverInteractions.push(entry);
  if (action === "negotiated") ride.status = "negotiating";
  await ride.save();

  emitUser(ride.client, "ride:driver_response", { rideId: ride.id, driverId: req.user.id, action, offeredPrice: entry.offeredPrice });
  if (action !== "rejected") {
    notify(ride.client, "ride_offer", action === "accepted" ? "A driver accepted" : "A driver sent an offer",
      `${req.user.firstName} ${action === "accepted" ? "can take your ride" : `offered ₦${offeredPrice}`}`, { rideId: ride.id });
  }
  res.json({ message: "Response sent" });
}));

router.post("/:id/approve", allow("client"), wrap(async (req, res) => {
  const ride = await load(req, { as: "client", statuses: ["pending", "negotiating"] });
  const it = ride.driverInteractions.find((x) => same(x.driverId, req.body.driverId) && x.action !== "rejected");
  if (!it) throw err(400, "That driver has not accepted or sent an offer");

  const price = it.action === "negotiated" ? it.offeredPrice : ride.desiredPrice || ride.calculatedPrice;
  const done = await Ride.findOneAndUpdate(
    { _id: ride._id, status: { $in: ["pending", "negotiating"] } },
    { status: "assigned", driver: it.driverId, finalPrice: price, "driverInteractions.$[m].clientResponse": "accepted" },
    { new: true, arrayFilters: [{ "m.driverId": it.driverId }] }
  );
  if (!done) throw err(409, "Ride was already assigned");
  await Ride.updateOne({ _id: ride._id }, { $set: { "driverInteractions.$[o].clientResponse": "declined" } }, { arrayFilters: [{ "o.driverId": { $ne: it.driverId } }] });

  cacheRide(done);
  closeRequest(ride.id, it.driverId, ride.client);
  emitUser(it.driverId, "ride:assigned", { rideId: ride.id });
  emitUser(ride.client, "ride:assigned", { rideId: ride.id });
  notify(it.driverId, "ride_assigned", "You got the ride", `Fare: ₦${price}`, { rideId: ride.id });
  res.json({ ride: done });
}));

router.post("/:id/decline", allow("client"), wrap(async (req, res) => {
  const ride = await load(req, { as: "client", statuses: ["pending", "negotiating"] });
  await Ride.updateOne({ _id: ride._id, "driverInteractions.driverId": req.body.driverId }, { $set: { "driverInteractions.$.clientResponse": "declined" } });
  emitUser(req.body.driverId, "ride:offer_declined", { rideId: ride.id });
  res.json({ message: "Declined" });
}));

/* ------------------------------ the trip itself ------------------------------ */
router.post("/:id/start", allow("driver"), wrap(async (req, res) => {
  const ride = await load(req, { as: "driver", statuses: ["assigned"] });
  const loc = online.get(String(req.user._id));
  if (!loc || haversine(loc, ride.pickupCoordinates) > 500) throw err(400, "Get within 500 m of the pickup point to start the ride");
  ride.status = "in_progress";
  ride.rideStartTime = new Date();
  await ride.save();
  cacheRide(ride);
  toBoth(ride, "ride:started");
  notify(ride.client, "ride_started", "Ride started", "Enjoy your trip. Cancellation is no longer possible.", { rideId: ride.id });
  res.json({ ride });
}));

router.post("/:id/end", allow("driver"), wrap(async (req, res) => {
  const ride = await load(req, { as: "driver", statuses: ["in_progress"] });
  ride.status = "completed";
  ride.rideEndTime = new Date();
  ride.rideDuration = Math.round((ride.rideEndTime - ride.rideStartTime) / 60000);
  ride.paymentStatus = "awaiting";
  await ride.save();
  dropRide(ride.id);
  await User.updateMany({ _id: { $in: [ride.client, ride.driver] } }, { $inc: { completedTrips: 1 } });
  toBoth(ride, "ride:completed", { amount: ride.finalPrice, method: ride.paymentMethod });
  notify(ride.client, "payment_due", "Trip finished", `Pay ₦${ride.finalPrice} by ${ride.paymentMethod}`, { rideId: ride.id });
  res.json({ ride });
}));

// Voucher redemption: plug your voucher service in here before marking paid (voucher fields exist on the model)
router.post("/:id/confirm-payment", allow("driver"), wrap(async (req, res) => {
  const ride = await load(req, { as: "driver", statuses: ["completed"] });
  ride.paymentStatus = "paid";
  await ride.save();
  toBoth(ride, "ride:payment", { status: "paid" });
  res.json({ ride });
}));

router.post("/:id/cancel", wrap(async (req, res) => {
  const ride = await load(req, { statuses: ["pending", "negotiating", "assigned"] }); // impossible once in_progress
  const who = same(ride.client, req.user._id) ? "client" : same(ride.driver, req.user._id) ? "driver" : null;
  if (!who) throw err(403, "Not your ride");
  ride.status = "cancelled";
  ride.cancelledBy = who;
  ride.cancellationReason = req.body.reason;
  await ride.save();
  dropRide(ride.id);
  emitRoom(ride.id, "ride:cancelled", { rideId: ride.id });
  toBoth(ride, "ride:cancelled", { by: who });
  const peer = who === "client" ? ride.driver : ride.client;
  if (peer) notify(peer, "ride_cancelled", "Ride cancelled", `The ${who} cancelled the ride.`, { rideId: ride.id });
  res.json({ ride });
}));

/* ------------------------------ after / safety ------------------------------ */
router.post("/:id/rate", wrap(async (req, res) => {
  const ride = await load(req, { statuses: ["completed"] });
  const n = Number(req.body.rating);
  if (!(n >= 1 && n <= 5)) throw err(400, "rating must be 1-5");

  const isClient = same(ride.client, req.user._id);
  if (!isClient && !same(ride.driver, req.user._id)) throw err(403, "Not your ride");
  if (isClient) { ride.driverRating = n; ride.driverReview = req.body.review; } else { ride.clientRating = n; ride.clientReview = req.body.review; }
  await ride.save();

  const target = isClient ? ride.driver : ride.client, field = isClient ? "driverRating" : "clientRating", key = isClient ? "driver" : "client";
  const [avg] = await Ride.aggregate([{ $match: { [key]: target, [field]: { $exists: true } } }, { $group: { _id: null, avg: { $avg: `$${field}` } } }]);
  await User.findByIdAndUpdate(target, { ratings: Number(avg.avg.toFixed(2)) });
  res.json({ message: "Thanks for rating" });
}));

router.post("/:id/report", wrap(async (req, res) => {
  const ride = await load(req);
  const isClient = same(ride.client, req.user._id);
  if (!isClient && !same(ride.driver, req.user._id)) throw err(403, "Not your ride");
  if (!req.body.reason) throw err(400, "reason is required");
  ride.reports.push({ reportedBy: req.user._id, reportType: isClient ? "driver" : "client", reason: req.body.reason, details: req.body.details });
  await ride.save();
  res.status(201).json({ message: "Report submitted" });
}));

router.post("/:id/sos", wrap(async (req, res) => {
  const ride = await load(req, { statuses: ["assigned", "in_progress"] });
  if (![ride.client, ride.driver].some((x) => same(x, req.user._id))) throw err(403, "Not your ride");
  ride.sosEvents.push({ by: req.user._id, lat: req.body.lat, lng: req.body.lng });
  await ride.save();

  const peer = same(ride.client, req.user._id) ? ride.driver : ride.client;
  const ev = { rideId: ride.id, by: req.user.id, name: req.user.firstName, lat: req.body.lat, lng: req.body.lng };
  emitUser(peer, "ride:sos", ev);
  notify(peer, "sos", "Emergency alert", `${req.user.firstName} pressed the emergency button.`, ev);
  (await User.find({ role: "admin" }).select("_id")).forEach((a) => {
    emitUser(a._id, "ride:sos", ev);
    notify(a._id, "sos", "SOS", `${req.user.firstName} needs help on ride ${ride.id}`, ev);
  });
  res.json({ message: "Emergency alert sent" });
}));

export default router;