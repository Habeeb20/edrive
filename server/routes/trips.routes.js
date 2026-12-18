// // server/routes/trips.js : ride history and full trip details for clients and drivers
// import { Router } from "express";
// import Ride from "../models/Ride.js";
// import { protect, allow } from "../middleware/index.js";

// const router = Router();
// router.use(protect);

// const wrap = (fn) => async (req, res) => {
//   try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
// };
// const same = (a, b) => String(a) === String(b);

// // What the other party's profile card needs (no documents, no email, no password)
// const PARTY =
//   "firstName lastName profilePicture ratings phoneNumber gender location createdAt completedTrips livenessVerified " +
//   "verified carDetails vehicleType gearType YOE languageSpoken";

// /**
//  * @swagger
//  * /trips:
//  *   get:
//  *     tags: [Trips]
//  *     security: [{bearerAuth: []}]
//  *     summary: "My ride history (client or driver) with summary totals. Paginated."
//  *     parameters:
//  *       - {in: query, name: status, schema: {type: string, enum: [completed, cancelled, in_progress, assigned, pending]}}
//  *       - {in: query, name: page, schema: {type: integer}}
//  *       - {in: query, name: limit, schema: {type: integer}}
//  *     responses: {200: {description: "{ rides[], page, pages, total, summary }"}}
//  * /trips/{id}:
//  *   get:
//  *     tags: [Trips]
//  *     security: [{bearerAuth: []}]
//  *     summary: "Full details of one trip: route, fare, both parties' profiles, ratings, booking-for-someone, cancellation"
//  *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
//  *     responses: {200: {description: "{ ride }"}}
//  */
// router.get("/", allow("client", "driver"), wrap(async (req, res) => {
//   const role = req.user.role;                       // "client" | "driver" (same names as the Ride fields)
//   const other = role === "client" ? "driver" : "client";
//   const mine = { [role]: req.user._id };
//   const filter = req.query.status ? { ...mine, status: req.query.status } : mine;
//   const limit = Math.min(50, Number(req.query.limit) || 15);
//   const page = Math.max(1, Number(req.query.page) || 1);
//   const done = (field) => ({ $cond: [{ $eq: ["$status", "completed"] }, field, 0] });

//   const [rides, total, [totals]] = await Promise.all([
//     Ride.find(filter)
//       .sort("-createdAt").skip((page - 1) * limit).limit(limit)
//       .select("-polyline -reports -sosEvents -driverInteractions")
//       .populate(other, "firstName lastName profilePicture ratings"),
//     Ride.countDocuments(filter),
//     Ride.aggregate([
//       { $match: mine },
//       { $group: {
//           _id: null,
//           trips: { $sum: 1 },
//           completed: { $sum: done(1) },
//           cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
//           amount: { $sum: done("$finalPrice") },
//           distance: { $sum: done("$distance") },
//       } },
//     ]),
//   ]);

//   res.json({
//     rides, page, total, pages: Math.max(1, Math.ceil(total / limit)),
//     summary: { trips: 0, completed: 0, cancelled: 0, amount: 0, distance: 0, ...totals, rating: req.user.ratings },
//   });
// }));

// router.get("/:id", wrap(async (req, res) => {
//   const ride = await Ride.findById(req.params.id)
//     .select("-driverInteractions")
//     .populate("client", PARTY)
//     .populate("driver", PARTY);
//   if (!ride) throw Object.assign(new Error("Trip not found"), { status: 404 });

//   const owns = [ride.client?._id, ride.driver?._id].some((id) => same(id, req.user._id));
//   if (!owns && req.user.role !== "admin") throw Object.assign(new Error("Not your trip"), { status: 403 });
//   res.json({ ride });
// }));

// export default router;










// server/routes/trips.js : ride history and full trip details for clients and drivers
import { Router } from "express";
import Ride from "../models/Ride.js";
import { protect, allow } from "../middleware/index.js";

const router = Router();
router.use(protect);

const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
};
const same = (a, b) => String(a) === String(b);

// What the other party's profile card needs (no documents, no email, no password)
const PARTY =
  "firstName lastName profilePicture ratings phoneNumber gender location createdAt completedTrips livenessVerified " +
  "verified carDetails vehicleType gearType YOE languageSpoken";

/**
 * @swagger
 * /trips:
 *   get:
 *     tags: [Trips]
 *     security: [{bearerAuth: []}]
 *     summary: "My ride history (client or driver) with summary totals. Paginated."
 *     parameters:
 *       - {in: query, name: serviceType, schema: {type: string, enum: [ride, airport]}}
 *       - {in: query, name: status, schema: {type: string, enum: [completed, cancelled, in_progress, assigned, pending]}}
 *       - {in: query, name: page, schema: {type: integer}}
 *       - {in: query, name: limit, schema: {type: integer}}
 *     responses: {200: {description: "{ rides[], page, pages, total, summary }"}}
 * /trips/{id}:
 *   get:
 *     tags: [Trips]
 *     security: [{bearerAuth: []}]
 *     summary: "Full details of one trip: route, fare, both parties' profiles, ratings, booking-for-someone, cancellation"
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     responses: {200: {description: "{ ride }"}}
 */
router.get("/", allow("client", "driver"), wrap(async (req, res) => {
  const role = req.user.role;                       // "client" | "driver" (same names as the Ride fields)
  const other = role === "client" ? "driver" : "client";
  const mine = { [role]: req.user._id };
  const filter = { ...mine, ...(req.query.status && { status: req.query.status }), ...(req.query.serviceType && { serviceType: req.query.serviceType }), ...(req.query.student === "1" && { isStudent: true }) };
  const limit = Math.min(50, Number(req.query.limit) || 15);
  const page = Math.max(1, Number(req.query.page) || 1);
  const done = (field) => ({ $cond: [{ $eq: ["$status", "completed"] }, field, 0] });

  const [rides, total, [totals]] = await Promise.all([
    Ride.find(filter)
      .sort("-createdAt").skip((page - 1) * limit).limit(limit)
      .select("-polyline -reports -sosEvents -driverInteractions")
      .populate(other, "firstName lastName profilePicture ratings"),
    Ride.countDocuments(filter),
    Ride.aggregate([
      { $match: mine },
      { $group: {
          _id: null,
          trips: { $sum: 1 },
          completed: { $sum: done(1) },
          cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          amount: { $sum: done("$finalPrice") },
          distance: { $sum: done("$distance") },
      } },
    ]),
  ]);

  res.json({
    rides, page, total, pages: Math.max(1, Math.ceil(total / limit)),
    summary: { trips: 0, completed: 0, cancelled: 0, amount: 0, distance: 0, ...totals, rating: req.user.ratings },
  });
}));

router.get("/:id", wrap(async (req, res) => {
  const ride = await Ride.findById(req.params.id)
    .select("-driverInteractions")
    .populate("client", PARTY)
    .populate("driver", PARTY);
  if (!ride) throw Object.assign(new Error("Trip not found"), { status: 404 });

  const owns = [ride.client?._id, ride.driver?._id].some((id) => same(id, req.user._id));
  if (!owns && req.user.role !== "admin") throw Object.assign(new Error("Not your trip"), { status: 403 });
  res.json({ ride });
}));

export default router;