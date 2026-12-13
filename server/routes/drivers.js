// // server/routes/drivers.js : ride-type request, REST fallback for ride offers, admin review
// import { Router } from "express";
// import User from "../models/User.js";
// import { protect, allow, upload, requireLiveness } from "../middleware/index.js";
// import { uploadToCloudinary } from "../config/index.js";
// import { notify } from "../services/notify.js";
// import { online, findOpenRides, approvedTypes, RADIUS_KM } from "../socket/index.js";

// const router = Router();
// router.use(protect);

// const TYPES = ["economy", "premium", "shared"];
// const wrap = (fn) => async (req, res) => {
//   try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
// };
// const blockedReason = (u) =>
//   !u.livenessVerified ? "Complete the face liveness check first"
//   : u.forcedOffline ? u.offlineReason || "You have been set offline by admin"
//   : !approvedTypes(u).length ? "Your ride types are awaiting admin approval"
//   : null;

// /**
//  * @swagger
//  * /drivers/nearby-rides:
//  *   get:
//  *     tags: [Driver]
//  *     security: [{bearerAuth: []}]
//  *     summary: "Open ride requests this driver may see (REST fallback for the socket push). Also reports why rides were skipped and whether the server sees the driver as online."
//  *     parameters: [{in: query, name: lat, required: true, schema: {type: number}}, {in: query, name: lng, required: true, schema: {type: number}}]
//  *     responses: {200: {description: "{ registered, types, radiusKm, open, wrongType, tooFar, offers[] }"}}
//  */
// router.get("/nearby-rides", allow("driver"), wrap(async (req, res) => {
//   const lat = Number(req.query.lat), lng = Number(req.query.lng);
//   if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error("lat and lng are required");

//   const id = String(req.user._id), types = approvedTypes(req.user), registered = online.has(id);
//   const base = { registered, types, radiusKm: RADIUS_KM, open: 0, wrongType: 0, tooFar: 0, offers: [] };

//   const blocked = blockedReason(req.user);
//   if (blocked) return res.json({ ...base, blocked });

//   if (registered) Object.assign(online.get(id), { lat, lng, at: Date.now() }); // keeps matching location fresh
//   const found = await findOpenRides(id, types, { lat, lng });
//   res.json({ ...base, open: found.total, wrongType: found.wrongType, tooFar: found.tooFar, offers: found.offers });
// }));

// router.post("/ride-type-request", allow("driver"), requireLiveness, upload.single("vehiclePhoto"), wrap(async (req, res) => {
//   const types = [].concat(req.body.types || []).flatMap((t) => t.split(",")).filter((t) => TYPES.includes(t));
//   if (!types.length || !req.body.reason || !req.file) throw new Error("types, reason and vehiclePhoto are required");
//   req.user.rideTypeRequest = {
//     types, reason: req.body.reason, status: "pending", approvedTypes: [],
//     vehiclePhoto: await uploadToCloudinary(req.file.buffer, "edrive/vehicles"),
//   };
//   await req.user.save();
//   res.json({ rideTypeRequest: req.user.rideTypeRequest });
// }));

// router.get("/admin/requests", allow("admin"), wrap(async (req, res) =>
//   res.json({
//     drivers: await User.find({ role: "driver", "rideTypeRequest.status": req.query.status || "pending" })
//       .select("firstName lastName email phoneNumber carDetails driverLicense livenessImage rideTypeRequest"),
//   })));

// router.patch("/admin/requests/:id", allow("admin"), wrap(async (req, res) => {
//   const { status, approvedTypes: approved = [], adminNote } = req.body;
//   if (!["approved", "rejected"].includes(status)) throw new Error("status must be approved or rejected");
//   const driver = await User.findByIdAndUpdate(req.params.id, {
//     "rideTypeRequest.status": status,
//     "rideTypeRequest.approvedTypes": status === "approved" ? approved.filter((t) => TYPES.includes(t)) : [],
//     "rideTypeRequest.adminNote": adminNote,
//   }, { new: true });
//   notify(driver._id, "ride_type", `Ride types ${status}`, adminNote || "", {});
//   res.json({ driver });
// }));

// export default router;




// server/routes/drivers.js : ride-type request, REST fallback for ride offers, admin review
import { Router } from "express";
import User from "../models/User.js";
import { protect, allow, upload, requireLiveness } from "../middleware/index.js";
import { uploadToCloudinary } from "../config/index.js";
import { notify } from "../services/notify.js";
import { online, findOpenRides, approvedTypes, RADIUS_KM } from "../socket/index.js";

const router = Router();
router.use(protect);

const TYPES = ["economy", "premium", "shared"];
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
};
const blockedReason = (u) =>
  !u.livenessVerified ? "Complete the face liveness check first"
  : u.forcedOffline ? u.offlineReason || "You have been set offline by admin"
  : !approvedTypes(u).length ? "Your ride types are awaiting admin approval"
  : null;

/**
 * @swagger
 * /drivers/nearby-rides:
 *   get:
 *     tags: [Driver]
 *     security: [{bearerAuth: []}]
 *     summary: "Open ride requests this driver may see (REST fallback for the socket push). Also reports why rides were skipped and whether the server sees the driver as online."
 *     parameters: [{in: query, name: lat, required: true, schema: {type: number}}, {in: query, name: lng, required: true, schema: {type: number}}]
 *     responses: {200: {description: "{ registered, types, radiusKm, open, wrongType, tooFar, offers[] }"}}
 */
router.get("/nearby-rides", allow("driver"), wrap(async (req, res) => {
  const lat = Number(req.query.lat), lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error("lat and lng are required");

  const id = String(req.user._id), types = approvedTypes(req.user), registered = online.has(id);
  const base = { registered, types, radiusKm: RADIUS_KM, open: 0, wrongType: 0, wrongRole: 0, tooFar: 0, offers: [] };

  const blocked = blockedReason(req.user);
  if (blocked) return res.json({ ...base, blocked });

  const me = { types, roles: req.user.driverRoles || [], bases: req.user.airportBase || [] };
  if (registered) Object.assign(online.get(id), me, { lat, lng, at: Date.now() }); // keeps location, ride types and roles fresh
  const found = await findOpenRides(id, me, { lat, lng });
  res.json({ ...base, open: found.total, wrongType: found.wrongType, wrongRole: found.wrongRole, tooFar: found.tooFar, offers: found.offers });
}));

router.post("/ride-type-request", allow("driver"), requireLiveness, upload.single("vehiclePhoto"), wrap(async (req, res) => {
  const types = [].concat(req.body.types || []).flatMap((t) => t.split(",")).filter((t) => TYPES.includes(t));
  if (!types.length || !req.body.reason || !req.file) throw new Error("types, reason and vehiclePhoto are required");
  req.user.rideTypeRequest = {
    types, reason: req.body.reason, status: "pending", approvedTypes: [],
    vehiclePhoto: await uploadToCloudinary(req.file.buffer, "edrive/vehicles"),
  };
  await req.user.save();
  res.json({ rideTypeRequest: req.user.rideTypeRequest });
}));

router.get("/admin/requests", allow("admin"), wrap(async (req, res) =>
  res.json({
    drivers: await User.find({ role: "driver", "rideTypeRequest.status": req.query.status || "pending" })
      .select("firstName lastName email phoneNumber carDetails driverLicense livenessImage rideTypeRequest"),
  })));

router.patch("/admin/requests/:id", allow("admin"), wrap(async (req, res) => {
  const { status, approvedTypes: approved = [], adminNote } = req.body;
  if (!["approved", "rejected"].includes(status)) throw new Error("status must be approved or rejected");
  const driver = await User.findByIdAndUpdate(req.params.id, {
    "rideTypeRequest.status": status,
    "rideTypeRequest.approvedTypes": status === "approved" ? approved.filter((t) => TYPES.includes(t)) : [],
    "rideTypeRequest.adminNote": adminNote,
  }, { new: true });
  notify(driver._id, "ride_type", `Ride types ${status}`, adminNote || "", {});
  res.json({ driver });
}));

export default router;