// server/routes/trucks.js : truck listings (browse, owner fleet, admin approval)
import { Router } from "express";
import { Truck, Rental, TRUCK_CATEGORIES, TRUCK_FEATURES } from "../models/Fleet.js";
import User from "../models/User.js";
import { protect, allow, upload, requireLiveness } from "../middleware/index.js";
import { uploadToCloudinary } from "../config/index.js";
import { notify } from "../services/notify.js";
import { PUBLIC_PROFILE_FIELDS } from "../services/profileFields.js";
import { nigeriaAirportsByState, stateLabel } from "../data/airports.js";
import { bad, parseDay, validateWindow, priceRental, isAvailable } from "../services/rental.js";

const router = Router();
router.use(protect);

const OWNERS = ["driver", "agent", "client"];
const same = (a, b) => String(a) === String(b);
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
};
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const list = (v) => { try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return String(v || "").split(",").map((x) => x.trim()).filter(Boolean); } };

const OWNER_CARD = PUBLIC_PROFILE_FIELDS;
const PUBLIC = "-plateNumber -registrationDoc -blocked -adminNote"; // never sent to browsing renters

const uploadFiles = upload.fields([{ name: "photos", maxCount: 6 }, { name: "registrationDoc", maxCount: 1 }]);
const EDITABLE = ["title", "category", "make", "model", "year", "plateNumber", "capacityTonnes", "transmission", "fuel", "description",
  "pricePerDay", "weeklyDiscountPct", "securityDeposit", "driverFeePerDay", "minDays", "maxDays"];
const NUMBERS = new Set(["year", "capacityTonnes", "pricePerDay", "weeklyDiscountPct", "securityDeposit", "driverFeePerDay", "minDays", "maxDays"]);

/** Copies allowed fields from a multipart body onto a truck document. */
const fill = (truck, b) => {
  EDITABLE.forEach((k) => { if (b[k] !== undefined && b[k] !== "") truck[k] = NUMBERS.has(k) ? Number(b[k]) : b[k]; });
  if (b.features !== undefined) truck.features = list(b.features).filter((f) => TRUCK_FEATURES.includes(f));
  if (b.driverAvailable !== undefined) truck.driverAvailable = b.driverAvailable === "true";
  if (b.instantBook !== undefined) truck.instantBook = b.instantBook === "true";
  if (b.state !== undefined || b.city !== undefined || b.address !== undefined) {
    truck.location = { state: b.state ?? truck.location?.state, city: b.city ?? truck.location?.city, address: b.address ?? truck.location?.address };
  }
};
const addFiles = async (truck, files = {}) => {
  for (const f of files.photos || []) truck.photos.push(await uploadToCloudinary(f.buffer, "edrive/trucks"));
  if (files.registrationDoc?.[0]) truck.registrationDoc = await uploadToCloudinary(files.registrationDoc[0].buffer, "edrive/truck-docs");
  if (truck.photos.length > 6) throw bad("A truck can have at most 6 photos");
};
const notifyAdmins = async (title, body, data) => (await User.find({ role: "admin" }).select("_id")).forEach((a) => notify(a._id, "truck", title, body, data));

/**
 * @swagger
 * /trucks/meta:
 *   get: {tags: [Trucks], security: [{bearerAuth: []}], summary: "Truck categories, features and states for filters and forms", responses: {200: {description: OK}}}
 */
router.get("/meta", wrap(async (_req, res) => res.json({
  categories: TRUCK_CATEGORIES, features: TRUCK_FEATURES,
  states: Object.keys(nigeriaAirportsByState).map((key) => ({ key, label: stateLabel(key) })),
})));

/**
 * @swagger
 * /trucks:
 *   get:
 *     tags: [Trucks]
 *     security: [{bearerAuth: []}]
 *     summary: "Browse active trucks. Filters: q, category, state, city, minPrice, maxPrice, capacity, withDriver, start, end (YYYY-MM-DD, only trucks free on those days), sort, page"
 *     responses: {200: {description: "{ trucks[], page, pages, total }"}}
 *   post:
 *     tags: [Trucks]
 *     security: [{bearerAuth: []}]
 *     summary: "Owner (driver or agent) lists a truck. multipart/form-data with photos[] (1 to 6) and an optional registrationDoc. Goes to admin for approval."
 *     responses: {201: {description: Created}}
 */
router.get("/", wrap(async (req, res) => {
  const q = req.query, filter = { status: "active", owner: { $ne: req.user._id } };
  if (q.category) filter.category = q.category;
  if (q.state) filter["location.state"] = q.state;
  if (q.city) filter["location.city"] = new RegExp(escapeRe(q.city), "i");
  if (q.capacity) filter.capacityTonnes = { $gte: Number(q.capacity) };
  if (q.withDriver === "1") filter.driverAvailable = true;
  if (q.minPrice || q.maxPrice) filter.pricePerDay = { ...(q.minPrice && { $gte: Number(q.minPrice) }), ...(q.maxPrice && { $lte: Number(q.maxPrice) }) };
  if (q.q) { const re = new RegExp(escapeRe(q.q), "i"); filter.$or = [{ title: re }, { make: re }, { model: re }]; }

  if (q.start && q.end) { // only trucks that are free for the whole window
    const start = parseDay(q.start), end = parseDay(q.end);
    const taken = await Rental.distinct("truck", { status: { $in: ["approved", "active"] }, start: { $lte: end }, end: { $gte: start } });
    filter._id = { $nin: taken };
    filter.blocked = { $not: { $elemMatch: { start: { $lte: end }, end: { $gte: start } } } };
  }

  const sorts = { price_asc: "pricePerDay", price_desc: "-pricePerDay", rating: "-rating", new: "-createdAt" };
  const limit = Math.min(30, Number(q.limit) || 12), page = Math.max(1, Number(q.page) || 1);
  const [trucks, total] = await Promise.all([
    Truck.find(filter).select(PUBLIC).sort(sorts[q.sort] || "-createdAt").skip((page - 1) * limit).limit(limit).populate("owner", OWNER_CARD),
    Truck.countDocuments(filter),
  ]);
  res.json({ trucks, page, total, pages: Math.max(1, Math.ceil(total / limit)) });
}));

router.post("/", allow(...OWNERS), requireLiveness, uploadFiles, wrap(async (req, res) => {
  const truck = new Truck({ owner: req.user._id });
  fill(truck, req.body);
  await addFiles(truck, req.files);
  if (!truck.photos.length) throw bad("Add at least one photo of the truck");
  if (!truck.location?.state) throw bad("Choose the state where the truck is kept");
  await truck.save();
  notifyAdmins("New truck to review", `${truck.title} (${truck.category})`, { truckId: truck.id });
  res.status(201).json({ truck });
}));

/** The owner's fleet, with the number of open requests per truck. */
router.get("/mine", allow(...OWNERS), wrap(async (req, res) => {
  const [trucks, open] = await Promise.all([
    Truck.find({ owner: req.user._id, status: { $ne: "removed" } }).sort("-createdAt"),
    Rental.aggregate([{ $match: { owner: req.user._id, status: "requested" } }, { $group: { _id: "$truck", n: { $sum: 1 } } }]),
  ]);
  const counts = Object.fromEntries(open.map((o) => [String(o._id), o.n]));
  res.json({ trucks: trucks.map((t) => ({ ...t.toObject(), pendingRequests: counts[String(t._id)] || 0 })) });
}));

/* ------------------------------ admin approval ------------------------------ */
/**
 * @swagger
 * /trucks/admin/list:
 *   get: {tags: [Admin], security: [{bearerAuth: []}], summary: "Trucks awaiting review (default status=pending), with owner, photos and registration document", responses: {200: {description: OK}}}
 * /trucks/admin/{id}:
 *   patch: {tags: [Admin], security: [{bearerAuth: []}], summary: "Approve (status=active) or reject (status=rejected, adminNote) a listing", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 */
router.get("/admin/list", allow("admin"), wrap(async (req, res) =>
  res.json({ trucks: await Truck.find({ status: req.query.status || "pending" }).sort("createdAt").populate("owner", `${OWNER_CARD} phoneNumber role`) })));

router.patch("/admin/:id", allow("admin"), wrap(async (req, res) => {
  const { status, adminNote } = req.body;
  if (!["active", "rejected"].includes(status)) throw bad("status must be active or rejected");
  const truck = await Truck.findByIdAndUpdate(req.params.id, { status, adminNote }, { new: true });
  if (!truck) throw bad("Truck not found", 404);
  notify(truck.owner, "truck", status === "active" ? "Your truck is live" : "Your truck was not approved", status === "active" ? `${truck.title} can now be rented.` : adminNote || "", { truckId: truck.id });
  res.json({ truck });
}));

/* ------------------------------- one truck ------------------------------- */
/**
 * @swagger
 * /trucks/{id}:
 *   get: {tags: [Trucks], security: [{bearerAuth: []}], summary: "Truck details, owner profile and already-booked date ranges. Plate number is only shown to the owner.", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 *   patch: {tags: [Trucks], security: [{bearerAuth: []}], summary: "Owner edits a listing (multipart). New photos are appended; removePhotos is a JSON array of URLs.", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 *   delete: {tags: [Trucks], security: [{bearerAuth: []}], summary: "Owner removes a listing (blocked while a rental is approved or active)", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /trucks/{id}/quote:
 *   post: {tags: [Trucks], security: [{bearerAuth: []}], summary: "Price and availability for a date range: { start, end, withDriver }", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: "{ days, rate, subtotal, discount, driverFee, deposit, total, available }"}}}
 * /trucks/{id}/status:
 *   patch: {tags: [Trucks], security: [{bearerAuth: []}], summary: "Owner pauses or re-activates an approved listing: { status: paused|active }", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /trucks/{id}/block:
 *   post: {tags: [Trucks], security: [{bearerAuth: []}], summary: "Owner blocks dates: { start, end, note }", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 */
const ownTruck = async (req) => {
  const truck = await Truck.findById(req.params.id);
  if (!truck || truck.status === "removed") throw bad("Truck not found", 404);
  if (!same(truck.owner, req.user._id)) throw bad("Not your truck", 403);
  return truck;
};

router.get("/:id", wrap(async (req, res) => {
  const truck = await Truck.findById(req.params.id).populate("owner", OWNER_CARD);
  if (!truck || truck.status === "removed") throw bad("Truck not found", 404);
  const isOwner = same(truck.owner._id, req.user._id), isAdmin = req.user.role === "admin";
  if (truck.status !== "active" && !isOwner && !isAdmin) throw bad("Truck not found", 404);

  const booked = await Rental.find({ truck: truck._id, status: { $in: ["approved", "active"] }, end: { $gte: new Date() } }).select("start end").sort("start");
  const data = truck.toObject();
  if (!isOwner && !isAdmin) { delete data.plateNumber; delete data.registrationDoc; delete data.blocked; delete data.adminNote; }
  res.json({ truck: data, bookedRanges: booked.map((r) => ({ start: r.start, end: r.end })), blockedRanges: data.blocked || [] });
}));

router.patch("/:id", allow(...OWNERS), uploadFiles, wrap(async (req, res) => {
  const truck = await ownTruck(req);
  fill(truck, req.body);
  if (req.body.removePhotos) { const gone = list(req.body.removePhotos); truck.photos = truck.photos.filter((p) => !gone.includes(p)); }
  await addFiles(truck, req.files);
  if (!truck.photos.length) throw bad("A truck needs at least one photo");
  if (truck.status === "rejected") truck.status = "pending"; // resubmit after fixing
  await truck.save();
  res.json({ truck });
}));

router.patch("/:id/status", allow(...OWNERS), wrap(async (req, res) => {
  const truck = await ownTruck(req);
  if (!["paused", "active"].includes(req.body.status)) throw bad("status must be paused or active");
  if (!["active", "paused"].includes(truck.status)) throw bad("Only approved listings can be paused or re-activated");
  truck.status = req.body.status;
  await truck.save();
  res.json({ truck });
}));

router.post("/:id/block", allow(...OWNERS), wrap(async (req, res) => {
  const truck = await ownTruck(req);
  const start = parseDay(req.body.start), end = parseDay(req.body.end);
  if (end < start) throw bad("End date must be on or after the start date");
  truck.blocked.push({ start, end, note: req.body.note });
  await truck.save();
  res.json({ truck });
}));

router.delete("/:id/block/:blockId", allow(...OWNERS), wrap(async (req, res) => {
  const truck = await ownTruck(req);
  truck.blocked.pull({ _id: req.params.blockId });
  await truck.save();
  res.json({ truck });
}));

router.delete("/:id", allow(...OWNERS), wrap(async (req, res) => {
  const truck = await ownTruck(req);
  if (await Rental.exists({ truck: truck._id, status: { $in: ["approved", "active"] } })) throw bad("Finish or cancel the current bookings first", 409);
  truck.status = "removed";
  await truck.save();
  res.json({ message: "Truck removed" });
}));

router.post("/:id/quote", wrap(async (req, res) => {
  const truck = await Truck.findOne({ _id: req.params.id, status: "active" });
  if (!truck) throw bad("Truck not found", 404);
  const start = parseDay(req.body.start), end = parseDay(req.body.end);
  const days = validateWindow(truck, start, end);
  const withDriver = req.body.withDriver === true && truck.driverAvailable;
  res.json({ ...priceRental(truck, days, withDriver), available: await isAvailable(truck, start, end), instantBook: truck.instantBook });
}));

export default router;