// server/routes/rentals.js : the rental lifecycle
//   requested -> approved -> active (handed over) -> returned -> completed        (or declined / cancelled)
import { Router } from "express";
import { Truck, Rental, RentalMessage } from "../models/Fleet.js";
import { protect, allow, requireLiveness } from "../middleware/index.js";
import User from "../models/User.js";
import { notify } from "../services/notify.js";
import { sendMail } from "../config/index.js";
import { PROFILE_FIELDS } from "../services/profileFields.js";
import { emitUser } from "../socket/index.js";
import { bad, today, parseDay, validateWindow, priceRental, isAvailable, countDays } from "../services/rental.js";

const router = Router();
router.use(protect);

const OWNERS = ["driver", "agent"];
const PERSON = PROFILE_FIELDS;
const same = (a, b) => String(a) === String(b);
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
};
const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Email, so an owner who is offline still hears about a new request. Never blocks or fails the booking. */
const emailOwner = async (rental, renter, truck) => {
  try {
    const owner = await User.findById(rental.owner).select("email firstName");
    if (!owner?.email) return;
    const base = (process.env.CLIENT_URL || "").split(",")[0].trim().replace(/\/$/, "");
    const p = rental.pricing, instant = rental.status === "approved";
    await sendMail(owner.email, instant ? `New booking: ${truck.title}` : `New rental request: ${truck.title}`, `
      <h2>Hi ${esc(owner.firstName)},</h2>
      <p><b>${esc(renter.firstName)} ${esc(renter.lastName)}</b> ${instant ? "booked" : "wants to rent"} <b>${esc(truck.title)}</b>.</p>
      <ul>
        <li>Dates: ${rental.start.toISOString().slice(0, 10)} to ${rental.end.toISOString().slice(0, 10)} (${p.days} day${p.days > 1 ? "s" : ""})</li>
        <li>Total: ${naira(p.total)}${p.deposit ? ` plus a ${naira(p.deposit)} deposit` : ""}</li>
        <li>Driver: ${rental.withDriver ? "requested" : "self-drive"} · Payment: ${esc(rental.paymentMethod)}</li>
        ${rental.purpose ? `<li>Purpose: ${esc(rental.purpose)}</li>` : ""}
      </ul>
      <p><a href="${base}/dashboard?tab=requests&open=${rental.id}">Review the request and the renter's profile</a></p>`);
  } catch (e) { console.error("[rental email]", e.message); }
};

/** Tell both people (real time) that something changed; the screens re-fetch. */
const push = (rental, event = "rental:updated", extra = {}) =>
  [rental.owner, rental.renter].forEach((id) => emitUser(id, event, { rentalId: rental.id, status: rental.status, ...extra }));
const stamp = (rental, by) => rental.timeline.push({ status: rental.status, by });

const load = async (req, { as, statuses } = {}) => {
  const rental = await Rental.findById(req.params.id);
  if (!rental) throw bad("Rental not found", 404);
  const isOwner = same(rental.owner, req.user._id), isRenter = same(rental.renter, req.user._id);
  if (!isOwner && !isRenter) throw bad("Not your rental", 403);
  if (as === "owner" && !isOwner) throw bad("Only the truck owner can do this", 403);
  if (as === "renter" && !isRenter) throw bad("Only the renter can do this", 403);
  if (statuses && !statuses.includes(rental.status)) throw bad(`This rental is ${rental.status}`, 409);
  return { rental, isOwner, isRenter };
};

/** Once one booking is approved, overlapping requests for the same truck are declined automatically. */
const declineClashes = async (rental) => {
  const clashes = await Rental.find({ truck: rental.truck, _id: { $ne: rental._id }, status: "requested", start: { $lte: rental.end }, end: { $gte: rental.start } });
  for (const c of clashes) {
    c.status = "declined";
    c.declineReason = "The truck was booked for these dates";
    stamp(c, rental.owner);
    await c.save();
    push(c);
    notify(c.renter, "rental", "Request declined", `${c.truckSnapshot.title} was booked by someone else for those dates.`, { rentalId: c.id });
  }
};

/**
 * @swagger
 * /rentals:
 *   post:
 *     tags: [Rentals]
 *     security: [{bearerAuth: []}]
 *     summary: "Client requests a truck: { truckId, start, end, withDriver, purpose, paymentMethod }. Instant-book trucks are approved immediately."
 *     responses: {201: {description: Created}}
 *   get:
 *     tags: [Rentals]
 *     security: [{bearerAuth: []}]
 *     summary: "My rentals. as=renter (default for clients) or as=owner (drivers and agents). Filter with status, page."
 *     responses: {200: {description: "{ rentals[], counts{}, page, pages }"}}
 */
router.post("/", allow("client"), requireLiveness, wrap(async (req, res) => {
  const b = req.body;
  const truck = await Truck.findOne({ _id: b.truckId, status: "active" });
  if (!truck) throw bad("This truck is not available for rent", 404);
  if (same(truck.owner, req.user._id)) throw bad("You cannot rent your own truck");

  const start = parseDay(b.start), end = parseDay(b.end);
  const days = validateWindow(truck, start, end);
  if (!(await isAvailable(truck, start, end))) throw bad("The truck is not available on those dates", 409);
  if (await Rental.exists({ truck: truck._id, renter: req.user._id, status: "requested", start: { $lte: end }, end: { $gte: start } })) throw bad("You already requested this truck for those dates", 409);

  const withDriver = b.withDriver === true || b.withDriver === "true";
  if (withDriver && !truck.driverAvailable) throw bad("This truck is not offered with a driver");

  const rental = new Rental({
    truck: truck._id, owner: truck.owner, renter: req.user._id,
    truckSnapshot: { title: truck.title, category: truck.category, photo: truck.photos[0], pricePerDay: truck.pricePerDay },
    start, end, withDriver, purpose: b.purpose,
    paymentMethod: b.paymentMethod === "cash" ? "cash" : "transfer",
    pricing: priceRental(truck, days, withDriver),
    status: truck.instantBook ? "approved" : "requested",
  });
  stamp(rental, req.user._id);
  await rental.save();
  if (rental.status === "approved") await declineClashes(rental);

  push(rental, "rental:requested");
  emailOwner(rental, req.user, truck);
  notify(truck.owner, "rental", rental.status === "approved" ? "New booking" : "New rental request",
    `${req.user.firstName} wants ${truck.title} for ${days} day${days > 1 ? "s" : ""} (${naira(rental.pricing.total)})`, { rentalId: rental.id });
  notify(req.user._id, "rental", rental.status === "approved" ? "Booking confirmed" : "Request sent", `${truck.title}: ${rental.status === "approved" ? "the owner's approval was automatic." : "waiting for the owner."}`, { rentalId: rental.id });
  res.status(201).json({ rental });
}));

router.get("/", wrap(async (req, res) => {
  const as = req.query.as || (OWNERS.includes(req.user.role) ? "owner" : "renter");
  const mine = { [as]: req.user._id }, other = as === "owner" ? "renter" : "owner";
  const filter = req.query.status ? { ...mine, status: req.query.status } : mine;
  const limit = Math.min(30, Number(req.query.limit) || 15), page = Math.max(1, Number(req.query.page) || 1);

  const [rentals, total, grouped] = await Promise.all([
    Rental.find(filter).sort("-createdAt").skip((page - 1) * limit).limit(limit).populate(other, "firstName lastName profilePicture ratings completedTrips livenessVerified"),
    Rental.countDocuments(filter),
    Rental.aggregate([{ $match: mine }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  res.json({ rentals, total, page, pages: Math.max(1, Math.ceil(total / limit)), counts: Object.fromEntries(grouped.map((g) => [g._id, g.n])) });
}));

/**
 * @swagger
 * /rentals/{id}:
 *   get: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Full rental: both people's profiles, truck, price breakdown, timeline. Plate and pickup address appear once approved.", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/approve:
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Owner approves a request (overlapping requests are declined automatically)", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/decline:
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Owner declines: { reason }", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/cancel:
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Renter (requested or approved) or owner (approved) cancels: { reason }", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/confirm-payment:
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Owner confirms the rental fee (and deposit) was received", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/handover:
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Owner hands the truck over (on or after the start date, payment confirmed)", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/return:
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Owner marks the truck returned; late days are charged at the daily rate", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/complete:
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Owner closes the rental and settles the deposit: { deduction, note }", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/rate:
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "After completion: renter rates the truck and owner, owner rates the renter { rating, review }", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 * /rentals/{id}/messages:
 *   get: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Chat history", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {200: {description: OK}}}
 *   post: {tags: [Rentals], security: [{bearerAuth: []}], summary: "Send a chat message { text }; delivered in real time as rental:message", parameters: [{in: path, name: id, required: true, schema: {type: string}}], responses: {201: {description: OK}}}
 */
router.get("/:id", wrap(async (req, res) => {
  const { rental, isOwner } = await load(req);
  await rental.populate([
    { path: "renter", select: PERSON },
    { path: "owner", select: PERSON },
    { path: "truck", select: "title category make model year capacityTonnes transmission fuel features photos location plateNumber pricePerDay" },
  ]);
  const data = rental.toObject();
  const revealed = isOwner || ["approved", "active", "returned", "completed"].includes(rental.status);
  if (!revealed) { delete data.truck?.plateNumber; if (data.truck) data.truck.location = { state: data.truck.location?.state, city: data.truck.location?.city }; }
  // Phone numbers are shared only once the owner has approved the booking
  if (!revealed) { delete data.owner?.phoneNumber; }
  res.json({ rental: data });
}));

router.post("/:id/approve", allow(...OWNERS), wrap(async (req, res) => {
  const { rental } = await load(req, { as: "owner", statuses: ["requested"] });
  const truck = await Truck.findById(rental.truck);
  if (!(await isAvailable(truck, rental.start, rental.end, rental._id))) throw bad("Those dates were just taken", 409);

  const done = await Rental.findOneAndUpdate({ _id: rental._id, status: "requested" }, { status: "approved", $push: { timeline: { status: "approved", by: req.user._id } } }, { new: true });
  if (!done) throw bad("This request was already handled", 409);
  await declineClashes(done);
  push(done);
  notify(done.renter, "rental", "Request approved", `${done.truckSnapshot.title} is yours from ${done.start.toISOString().slice(0, 10)}. Arrange payment with the owner.`, { rentalId: done.id });
  res.json({ rental: done });
}));

router.post("/:id/decline", allow(...OWNERS), wrap(async (req, res) => {
  const { rental } = await load(req, { as: "owner", statuses: ["requested"] });
  rental.status = "declined";
  rental.declineReason = req.body.reason;
  stamp(rental, req.user._id);
  await rental.save();
  push(rental);
  notify(rental.renter, "rental", "Request declined", req.body.reason || `${rental.truckSnapshot.title} is not available.`, { rentalId: rental.id });
  res.json({ rental });
}));

router.post("/:id/cancel", wrap(async (req, res) => {
  const { rental, isOwner } = await load(req, { statuses: ["requested", "approved"] });
  if (isOwner && rental.status === "requested") throw bad("Decline the request instead");
  if (rental.paymentStatus === "paid" && !isOwner) throw bad("Payment was already confirmed. Please agree a refund with the owner and ask them to cancel.", 409);
  rental.status = "cancelled";
  rental.cancelledBy = isOwner ? "owner" : "renter";
  rental.cancellationReason = req.body.reason;
  stamp(rental, req.user._id);
  await rental.save();
  push(rental);
  notify(isOwner ? rental.renter : rental.owner, "rental", "Rental cancelled", `The ${rental.cancelledBy} cancelled ${rental.truckSnapshot.title}.`, { rentalId: rental.id });
  res.json({ rental });
}));

router.post("/:id/confirm-payment", allow(...OWNERS), wrap(async (req, res) => {
  const { rental } = await load(req, { as: "owner", statuses: ["approved", "active"] });
  rental.paymentStatus = "paid";
  rental.depositStatus = rental.pricing.deposit > 0 ? "held" : "none";
  await rental.save();
  push(rental);
  notify(rental.renter, "rental", "Payment confirmed", `The owner confirmed ${naira(rental.pricing.total)}${rental.pricing.deposit ? ` plus a ${naira(rental.pricing.deposit)} deposit` : ""}.`, { rentalId: rental.id });
  res.json({ rental });
}));

router.post("/:id/handover", allow(...OWNERS), wrap(async (req, res) => {
  const { rental } = await load(req, { as: "owner", statuses: ["approved"] });
  if (rental.start > today()) throw bad("The rental starts later. Hand over on or after the start date.");
  if (rental.paymentStatus !== "paid") throw bad("Confirm that payment was received before handing over the truck");
  rental.status = "active";
  rental.handoverAt = new Date();
  stamp(rental, req.user._id);
  await rental.save();
  push(rental);
  notify(rental.renter, "rental", "Truck handed over", `Return ${rental.truckSnapshot.title} by ${rental.end.toISOString().slice(0, 10)}.`, { rentalId: rental.id });
  res.json({ rental });
}));

router.post("/:id/return", allow(...OWNERS), wrap(async (req, res) => {
  const { rental } = await load(req, { as: "owner", statuses: ["active"] });
  rental.status = "returned";
  rental.returnedAt = new Date();
  rental.lateDays = Math.max(0, countDays(rental.end, today()) - 1); // days after the agreed end date
  rental.lateFee = rental.lateDays * rental.pricing.rate;
  stamp(rental, req.user._id);
  await rental.save();
  push(rental);
  notify(rental.renter, "rental", "Truck returned", rental.lateFee ? `Late fee: ${naira(rental.lateFee)} (${rental.lateDays} day${rental.lateDays > 1 ? "s" : ""}).` : "Thank you. The owner will close the rental shortly.", { rentalId: rental.id });
  res.json({ rental });
}));

router.post("/:id/complete", allow(...OWNERS), wrap(async (req, res) => {
  const { rental } = await load(req, { as: "owner", statuses: ["returned"] });
  const deduction = Math.max(0, Number(req.body.deduction) || 0);
  if (deduction > rental.pricing.deposit) throw bad(`Deductions cannot exceed the deposit (${naira(rental.pricing.deposit)})`);
  rental.depositDeduction = deduction;
  rental.depositStatus = rental.pricing.deposit === 0 ? "none" : deduction ? "partial" : "returned";
  rental.closingNote = req.body.note;
  rental.status = "completed";
  stamp(rental, req.user._id);
  await rental.save();
  await Truck.updateOne({ _id: rental.truck }, { $inc: { completedRentals: 1 } });
  push(rental);
  notify(rental.renter, "rental", "Rental completed", deduction ? `${naira(deduction)} was deducted from your deposit. ${req.body.note || ""}` : "Your deposit is returned in full. Please rate your experience.", { rentalId: rental.id });
  res.json({ rental });
}));

router.post("/:id/rate", wrap(async (req, res) => {
  const { rental, isOwner } = await load(req, { statuses: ["completed"] });
  const n = Number(req.body.rating);
  if (!(n >= 1 && n <= 5)) throw bad("rating must be 1 to 5");
  if (isOwner) { rental.renterRating = n; rental.renterReview = req.body.review; }
  else { rental.truckRating = n; rental.truckReview = req.body.review; }
  await rental.save();

  if (!isOwner) { // keep the truck's average up to date
    const [avg] = await Rental.aggregate([{ $match: { truck: rental.truck, truckRating: { $exists: true } } }, { $group: { _id: null, avg: { $avg: "$truckRating" }, n: { $sum: 1 } } }]);
    await Truck.updateOne({ _id: rental.truck }, { rating: Number(avg.avg.toFixed(2)), reviews: avg.n });
  }
  res.json({ message: "Thanks for rating" });
}));

router.get("/:id/messages", wrap(async (req, res) => {
  const { rental } = await load(req);
  res.json({ messages: await RentalMessage.find({ rental: rental._id }).sort("createdAt") });
}));

router.post("/:id/messages", wrap(async (req, res) => {
  const { rental } = await load(req, { statuses: ["requested", "approved", "active", "returned", "completed"] });
  const text = String(req.body.text || "").trim().slice(0, 1000);
  if (!text) throw bad("Write a message first");
  const message = await RentalMessage.create({ rental: rental._id, from: req.user._id, text });
  [rental.owner, rental.renter].forEach((id) => emitUser(id, "rental:message", message));
  res.status(201).json({ message });
}));

export default router;