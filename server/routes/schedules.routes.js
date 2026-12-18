// server/routes/schedules.js : scheduled rides
//   post a ride -> people send interest -> poster accepts (never more than the seats declared) -> ride becomes "occupied"
//   -> poster starts the trip (live tracking) -> completes it.   Private chat per interested person, real-time events, notifications.
import { Router } from "express";
import { Schedule, ScheduleInterest, ScheduleMessage } from "../models/Schedule.js";
import { Notification } from "../models/Misc.js";
import { protect, allow, requireLiveness } from "../middleware/index.js";
import { getQuote } from "../services/geo.js";
import { notify } from "../services/notify.js";
import { trackSchedule, untrackSchedule } from "../services/scheduleTracking.js";
import { emitUser, emitAll } from "../socket/index.js";

const router = Router();
router.use(protect);

/* --------------------------------- helpers --------------------------------- */
const MEMBERS = ["client", "driver", "agent"]; // everyone except admin can post and join
const DAY = 86400000;
const OWNER_CARD = "firstName lastName profilePicture ratings gender location createdAt completedTrips livenessVerified verified companyName agentRegion carDetails vehicleType";
const PASSENGER_CARD = "firstName lastName profilePicture ratings gender location createdAt completedTrips livenessVerified emailVerified phoneNumber";
const NO_GEO = "-origin.point -destination.point";

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const same = (a, b) => String(a) === String(b);
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
};
const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const short = (s = "") => (s.length > 40 ? `${s.slice(0, 38)}…` : s);
const when = (d) => new Date(d).toLocaleString("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const whole = (v, min, max, label) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw bad(`${label} must be a whole number from ${min} to ${max}`);
  return n;
};
const place = (p, label) => {
  const lat = Number(p?.lat), lng = Number(p?.lng);
  if (!p?.address || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw bad(`Choose the ${label} from the suggestions`);
  return { address: String(p.address).trim(), lat, lng, point: { type: "Point", coordinates: [lng, lat] } };
};

const brief = (s) => ({ id: s.id, status: s.status, seatsLeft: s.seatsLeft, departAt: s.departAt });
const broadcast = (s) => emitAll("schedule:changed", brief(s)); // every browse page updates live
const tell = (userIds, event, payload) => userIds.forEach((id) => emitUser(id, event, payload));
const peopleOn = async (s) => [String(s.owner), ...(await ScheduleInterest.find({ schedule: s._id, status: { $in: ["pending", "accepted"] } }).distinct("passenger")).map(String)];

const ownSchedule = async (req) => {
  const s = await Schedule.findById(req.params.id);
  if (!s) throw bad("Scheduled ride not found", 404);
  if (!same(s.owner, req.user._id)) throw bad("Only the person who posted this ride can do that", 403);
  return s;
};
const stateError = (s) => (s.status === "occupied" ? "Your ride is full" : `This ride is ${s.status.replace("_", " ")}`);

/** Decline everyone still waiting, tell them why. */
const declinePending = async (s, reason) => {
  const waiting = await ScheduleInterest.find({ schedule: s._id, status: "pending" });
  for (const i of waiting) {
    i.status = "declined"; i.declineReason = reason; i.decidedAt = new Date();
    await i.save();
    tell([i.passenger], "schedule:updated", { scheduleId: s.id, interestId: i.id, status: "declined" });
    notify(i.passenger, "schedule", "Request not accepted", `${reason} (${short(s.destination.address)}).`, { scheduleId: s.id, interestId: i.id });
  }
};

/* ============================== browse and post ============================== */
/**
 * @swagger
 * /schedules:
 *   get:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Browse upcoming scheduled rides (everyone can see them). Filters: fromLat/fromLng/fromKm (leaving near), toLat/toLng/toKm (going near), date (YYYY-MM-DD), maxPrice, seats (at least this many left), includeFull=1 (also show occupied rides), page"
 *     responses: {200: {description: "{ schedules[], page, pages, total }"}}
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Post a scheduled ride. Body: { origin: {address, lat, lng}, destination: {address, lat, lng}, departAt (ISO), seats (1 to 8), pricePerSeat, vehicle, note }. Needs the face check. The route, distance and ETA are looked up once (cached)."
 *     responses: {201: {description: Created}}
 */
router.get("/", wrap(async (req, res) => {
  const q = req.query;
  const earliest = new Date(Date.now() - 30 * 60000); // rides that left more than 30 minutes ago are hidden
  const filter = { status: q.includeFull === "1" ? { $in: ["open", "occupied"] } : "open", departAt: { $gte: earliest } };
  if (q.date) {
    const start = new Date(`${q.date}T00:00:00+01:00`);
    if (Number.isNaN(start.getTime())) throw bad("date must look like YYYY-MM-DD");
    filter.departAt = { $gte: new Date(Math.max(start.getTime(), earliest.getTime())), $lt: new Date(start.getTime() + DAY) };
  }
  if (q.maxPrice) filter.pricePerSeat = { $lte: Number(q.maxPrice) };
  if (q.seats) filter.seatsLeft = { $gte: Number(q.seats) };
  const near = (lat, lng, km) => ({ $geoWithin: { $centerSphere: [[Number(lng), Number(lat)], (Number(km) || 15) / 6378.1] } });
  if (q.fromLat && q.fromLng) filter["origin.point"] = near(q.fromLat, q.fromLng, q.fromKm);
  if (q.toLat && q.toLng) filter["destination.point"] = near(q.toLat, q.toLng, q.toKm);

  const limit = Math.min(30, Number(q.limit) || 12), page = Math.max(1, Number(q.page) || 1);
  const [list, total] = await Promise.all([
    Schedule.find(filter).select(`${NO_GEO} -polyline`).sort("departAt").skip((page - 1) * limit).limit(limit).populate("owner", OWNER_CARD),
    Schedule.countDocuments(filter),
  ]);
  const mine = await ScheduleInterest.find({ schedule: { $in: list.map((s) => s._id) }, passenger: req.user._id, status: { $in: ["pending", "accepted"] } }).select("schedule status");
  const mineBy = Object.fromEntries(mine.map((i) => [String(i.schedule), i.status]));
  res.json({
    schedules: list.map((s) => ({ ...s.toObject(), isMine: same(s.owner._id, req.user._id), myInterest: mineBy[String(s._id)] || null })),
    page, total, pages: Math.max(1, Math.ceil(total / limit)),
  });
}));

router.post("/", allow(...MEMBERS), requireLiveness, wrap(async (req, res) => {
  const b = req.body;
  const origin = place(b.origin, "pickup point"), destination = place(b.destination, "destination");
  const departAt = new Date(b.departAt);
  if (Number.isNaN(departAt.getTime())) throw bad("Choose the date and time you are leaving");
  if (departAt < new Date(Date.now() + 10 * 60000)) throw bad("The departure time must be at least 10 minutes from now");
  if (departAt > new Date(Date.now() + 30 * DAY)) throw bad("You can schedule a ride up to 30 days ahead");
  const seats = whole(b.seats, 1, 8, "Number of passengers");
  const price = Number(b.pricePerSeat);
  if (!(price >= 0 && price <= 1000000)) throw bad("Enter a valid price per passenger");
  if (await Schedule.countDocuments({ owner: req.user._id, status: { $in: ["open", "occupied", "in_progress"] } }) >= 5) throw bad("You already have 5 active scheduled rides", 409);

  const route = await getQuote(origin, destination); // one cached lookup: distance, minutes and the map line
  const s = await Schedule.create({
    owner: req.user._id, origin, destination, departAt, seatsTotal: seats, seatsLeft: seats, pricePerSeat: price,
    vehicle: b.vehicle, note: b.note, distanceKm: route.distanceKm, durationMin: route.durationMin, polyline: route.polyline,
  });
  emitAll("schedule:new", brief(s));
  notify(req.user._id, "schedule", "Your ride is posted", `${short(destination.address)} · ${when(departAt)} · ${seats} seat${seats > 1 ? "s" : ""} at ${naira(price)}`, { scheduleId: s.id });
  res.status(201).json({ schedule: s });
}));

/**
 * @swagger
 * /schedules/mine:
 *   get:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "as=owner (default): rides I posted, with how many requests are pending and seats accepted. as=passenger: rides I asked to join."
 *     parameters: [{in: query, name: as, schema: {type: string, enum: [owner, passenger]}}]
 *     responses: {200: {description: "{ schedules[] } or { interests[] }"}}
 */
router.get("/mine", wrap(async (req, res) => {
  if (req.query.as === "passenger") {
    const interests = await ScheduleInterest.find({ passenger: req.user._id, status: { $ne: "withdrawn" } }).sort("-createdAt").limit(50)
      .populate({ path: "schedule", select: `${NO_GEO} -polyline`, populate: { path: "owner", select: OWNER_CARD } });
    return res.json({ interests: interests.filter((i) => i.schedule) });
  }
  const list = await Schedule.find({ owner: req.user._id }).select(`${NO_GEO} -polyline`).sort("-departAt").limit(50);
  const rows = await ScheduleInterest.aggregate([
    { $match: { schedule: { $in: list.map((s) => s._id) }, status: { $in: ["pending", "accepted"] } } },
    { $group: { _id: { s: "$schedule", st: "$status" }, n: { $sum: 1 } } },
  ]);
  const count = (id, st) => rows.find((r) => String(r._id.s) === String(id) && r._id.st === st)?.n || 0;
  res.json({ schedules: list.map((s) => ({ ...s.toObject(), pending: count(s._id, "pending"), accepted: count(s._id, "accepted") })) });
}));

/**
 * @swagger
 * /schedules/{id}:
 *   get:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "One scheduled ride with the poster's profile and route. The poster also gets every interested person (full profile, phone). Others get their own request. The poster's phone is shown only to accepted passengers."
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     responses: {200: {description: "{ schedule, role: owner|passenger, myInterest, interests[] }"}}
 */
router.get("/:id", wrap(async (req, res) => {
  const s = await Schedule.findById(req.params.id).select(NO_GEO).populate("owner", `${OWNER_CARD} phoneNumber`);
  if (!s) throw bad("Scheduled ride not found", 404);
  const isOwner = same(s.owner._id, req.user._id);
  const data = s.toObject();

  if (isOwner) {
    const interests = await ScheduleInterest.find({ schedule: s._id, status: { $ne: "withdrawn" } }).sort("createdAt").populate("passenger", PASSENGER_CARD);
    return res.json({ schedule: data, role: "owner", interests });
  }
  const myInterest = await ScheduleInterest.findOne({ schedule: s._id, passenger: req.user._id, status: { $ne: "withdrawn" } }).sort("-createdAt");
  if (myInterest?.status !== "accepted") delete data.owner.phoneNumber;
  res.json({ schedule: data, role: "passenger", myInterest });
}));

/* ============================ interest and decisions ========================== */
/**
 * @swagger
 * /schedules/{id}/interest:
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Send interest in a ride: { seats (default 1), message, paymentMethod: cash|transfer }. Only while the ride is open (not occupied) and seats are free."
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     responses: {201: {description: Created}}
 * /schedules/{id}/interests/{iid}/accept:
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Poster accepts a request. Refused if it would exceed the declared seats. When the last seat is taken the ride becomes occupied and remaining requests are declined automatically."
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}, {in: path, name: iid, required: true, schema: {type: string}}]
 *     responses: {200: {description: OK}}
 * /schedules/{id}/interests/{iid}/decline:
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Poster declines a pending request: { reason }"
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}, {in: path, name: iid, required: true, schema: {type: string}}]
 *     responses: {200: {description: OK}}
 * /schedules/{id}/interests/{iid}/withdraw:
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Passenger withdraws a pending request, or cancels an accepted seat before the trip starts (the seats are freed and an occupied ride reopens)"
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}, {in: path, name: iid, required: true, schema: {type: string}}]
 *     responses: {200: {description: OK}}
 */
router.post("/:id/interest", allow(...MEMBERS), requireLiveness, wrap(async (req, res) => {
  const s = await Schedule.findById(req.params.id);
  if (!s) throw bad("Scheduled ride not found", 404);
  if (same(s.owner, req.user._id)) throw bad("This is your own ride");
  if (s.status !== "open") throw bad(s.status === "occupied" ? "This ride is full" : `This ride is ${s.status.replace("_", " ")}`, 409);
  if (s.departAt < new Date()) throw bad("This ride has already left", 409);

  const seats = whole(req.body.seats ?? 1, 1, 8, "Seats");
  if (seats > s.seatsLeft) throw bad(`Only ${s.seatsLeft} seat${s.seatsLeft === 1 ? " is" : "s are"} left`, 409);
  if (await ScheduleInterest.exists({ schedule: s._id, passenger: req.user._id, status: { $in: ["pending", "accepted"] } })) throw bad("You already sent interest in this ride", 409);

  const interest = await ScheduleInterest.create({
    schedule: s._id, passenger: req.user._id, seats, amount: seats * s.pricePerSeat,
    message: req.body.message, paymentMethod: req.body.paymentMethod === "transfer" ? "transfer" : "cash",
  });
  tell([s.owner], "schedule:interest", { scheduleId: s.id, interestId: interest.id });
  notify(s.owner, "schedule", "Someone wants a seat", `${req.user.firstName} asked for ${seats} seat${seats > 1 ? "s" : ""} to ${short(s.destination.address)} (${naira(interest.amount)})`, { scheduleId: s.id, interestId: interest.id });
  res.status(201).json({ interest });
}));

router.post("/:id/interests/:iid/accept", wrap(async (req, res) => {
  const s = await ownSchedule(req);
  const interest = await ScheduleInterest.findOne({ _id: req.params.iid, schedule: s._id, status: "pending" });
  if (!interest) throw bad("This request is no longer waiting", 409);
  if (s.status !== "open") throw bad(stateError(s), 409);

  // One atomic step: take the seats only while enough are left, and flip to "occupied" when none remain.
  // Two simultaneous accepts can never go past the number of passengers the poster declared.
  const updated = await Schedule.findOneAndUpdate(
    { _id: s._id, status: "open", seatsLeft: { $gte: interest.seats } },
    [
      { $set: { seatsLeft: { $subtract: ["$seatsLeft", interest.seats] } } },
      { $set: { status: { $cond: [{ $eq: ["$seatsLeft", 0] }, "occupied", "$status"] } } },
    ],
    { new: true }
  );
  if (!updated) throw bad(`You only have ${s.seatsLeft} seat${s.seatsLeft === 1 ? "" : "s"} left, so you cannot accept ${interest.seats}. Decline this request instead.`, 409);

  interest.status = "accepted"; interest.decidedAt = new Date();
  await interest.save();
  notify(interest.passenger, "schedule", "You got a seat", `${req.user.firstName} accepted you: ${short(s.destination.address)}, ${when(s.departAt)} (${naira(interest.amount)}).`, { scheduleId: s.id, interestId: interest.id });
  tell([interest.passenger, s.owner], "schedule:updated", { scheduleId: s.id, interestId: interest.id, status: "accepted" });

  if (updated.status === "occupied") await declinePending(updated, "This ride is now full"); // nobody else can join
  broadcast(updated);
  res.json({ schedule: updated, interest });
}));

router.post("/:id/interests/:iid/decline", wrap(async (req, res) => {
  const s = await ownSchedule(req);
  const interest = await ScheduleInterest.findOne({ _id: req.params.iid, schedule: s._id, status: "pending" });
  if (!interest) throw bad("This request is no longer waiting", 409);
  interest.status = "declined"; interest.declineReason = req.body.reason; interest.decidedAt = new Date();
  await interest.save();
  tell([interest.passenger], "schedule:updated", { scheduleId: s.id, interestId: interest.id, status: "declined" });
  notify(interest.passenger, "schedule", "Request not accepted", req.body.reason || `${short(s.destination.address)}: the poster could not take you.`, { scheduleId: s.id, interestId: interest.id });
  res.json({ interest });
}));

router.post("/:id/interests/:iid/withdraw", wrap(async (req, res) => {
  const interest = await ScheduleInterest.findOne({ _id: req.params.iid, schedule: req.params.id, passenger: req.user._id, status: { $in: ["pending", "accepted"] } });
  if (!interest) throw bad("Nothing to withdraw", 404);
  const s = await Schedule.findById(req.params.id);

  if (interest.status === "accepted") {
    if (!["open", "occupied"].includes(s.status)) throw bad("The trip has already started, so you can no longer cancel", 409);
    const freed = await Schedule.findOneAndUpdate( // give the seats back; an occupied ride reopens
      { _id: s._id, status: { $in: ["open", "occupied"] } },
      [
        { $set: { seatsLeft: { $add: ["$seatsLeft", interest.seats] } } },
        { $set: { status: { $cond: [{ $eq: ["$status", "occupied"] }, "open", "$status"] } } },
      ],
      { new: true }
    );
    if (freed) broadcast(freed);
  }
  interest.status = "withdrawn"; interest.decidedAt = new Date();
  await interest.save();
  tell([s.owner], "schedule:updated", { scheduleId: s.id, interestId: interest.id, status: "withdrawn" });
  notify(s.owner, "schedule", "A passenger cancelled", `${req.user.firstName} is no longer coming (${interest.seats} seat${interest.seats > 1 ? "s" : ""}).`, { scheduleId: s.id, interestId: interest.id });
  res.json({ interest });
}));

/* =================================== the trip ================================= */
/**
 * @swagger
 * /schedules/{id}/start:
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Poster starts the trip (up to 1 hour before departure, at least one accepted passenger). Waiting requests are declined and accepted passengers can follow the poster live (socket schedule:position). The poster's app sends schedule:location {scheduleId, lat, lng} about every 5 seconds."
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     responses: {200: {description: OK}}
 * /schedules/{id}/complete:
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Poster ends the trip"
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     responses: {200: {description: OK}}
 * /schedules/{id}/cancel:
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Poster cancels a ride that has not started: { reason }. Everyone involved is told. Not possible once the trip started."
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     responses: {200: {description: OK}}
 * /schedules/{id}/interests/{iid}/confirm-payment:
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Poster confirms an accepted passenger has paid (once the trip started)"
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}, {in: path, name: iid, required: true, schema: {type: string}}]
 *     responses: {200: {description: OK}}
 */
router.post("/:id/start", wrap(async (req, res) => {
  const s = await ownSchedule(req);
  if (!["open", "occupied"].includes(s.status)) throw bad(`This ride is ${s.status.replace("_", " ")}`, 409);
  if (s.departAt.getTime() - Date.now() > 60 * 60000) throw bad(`You can start the trip up to 1 hour before ${when(s.departAt)}`);
  const riders = await ScheduleInterest.find({ schedule: s._id, status: "accepted" }).distinct("passenger");
  if (!riders.length) throw bad("Accept at least one passenger before you start");

  s.status = "in_progress"; s.startedAt = new Date();
  await s.save();
  await declinePending(s, "The trip has already started");
  trackSchedule(s, riders);
  tell(riders.map(String), "schedule:updated", { scheduleId: s.id, status: "in_progress" });
  riders.forEach((id) => notify(id, "schedule", "Your ride is on the way", `${req.user.firstName} has started the trip to ${short(s.destination.address)}. Follow it live.`, { scheduleId: s.id }));
  broadcast(s);
  res.json({ schedule: s });
}));

router.post("/:id/complete", wrap(async (req, res) => {
  const s = await ownSchedule(req);
  if (s.status !== "in_progress") throw bad(`This ride is ${s.status.replace("_", " ")}`, 409);
  s.status = "completed"; s.completedAt = new Date();
  await s.save();
  untrackSchedule(s._id);
  const accepted = await ScheduleInterest.find({ schedule: s._id, status: "accepted" });
  accepted.forEach((i) => {
    tell([i.passenger], "schedule:updated", { scheduleId: s.id, status: "completed" });
    notify(i.passenger, "schedule", "Trip completed", `Please pay ${naira(i.amount)} (${i.paymentMethod}) to ${req.user.firstName}.`, { scheduleId: s.id, interestId: i.id });
  });
  broadcast(s);
  res.json({ schedule: s });
}));

router.post("/:id/cancel", wrap(async (req, res) => {
  const s = await ownSchedule(req);
  if (!["open", "occupied"].includes(s.status)) throw bad(s.status === "in_progress" ? "The trip has started and cannot be cancelled" : `This ride is ${s.status.replace("_", " ")}`, 409);
  s.status = "cancelled"; s.cancelReason = req.body.reason;
  await s.save();
  const people = await ScheduleInterest.find({ schedule: s._id, status: { $in: ["pending", "accepted"] } });
  for (const i of people) {
    i.status = "declined"; i.declineReason = "The ride was cancelled"; i.decidedAt = new Date();
    await i.save();
    tell([i.passenger], "schedule:updated", { scheduleId: s.id, status: "cancelled" });
    notify(i.passenger, "schedule", "Ride cancelled", `${req.user.firstName} cancelled the ride to ${short(s.destination.address)}.${req.body.reason ? ` ${req.body.reason}` : ""}`, { scheduleId: s.id });
  }
  broadcast(s);
  res.json({ schedule: s });
}));

router.post("/:id/interests/:iid/confirm-payment", wrap(async (req, res) => {
  const s = await ownSchedule(req);
  if (!["in_progress", "completed"].includes(s.status)) throw bad("You can confirm payment once the trip has started", 409);
  const interest = await ScheduleInterest.findOne({ _id: req.params.iid, schedule: s._id, status: "accepted" });
  if (!interest) throw bad("Passenger not found", 404);
  interest.paymentStatus = "paid";
  await interest.save();
  tell([interest.passenger, s.owner], "schedule:updated", { scheduleId: s.id, interestId: interest.id, status: s.status });
  notify(interest.passenger, "schedule", "Payment confirmed", `${req.user.firstName} confirmed your ${naira(interest.amount)}.`, { scheduleId: s.id, interestId: interest.id });
  res.json({ interest });
}));

/* ==================================== chat =================================== */
/**
 * @swagger
 * /schedules/{id}/interests/{iid}/messages:
 *   get:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Private chat between the poster and one interested person"
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}, {in: path, name: iid, required: true, schema: {type: string}}]
 *     responses: {200: {description: "{ messages[] }"}}
 *   post:
 *     tags: [Schedules]
 *     security: [{bearerAuth: []}]
 *     summary: "Send a chat message { text }. Delivered in real time as schedule:message."
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}, {in: path, name: iid, required: true, schema: {type: string}}]
 *     responses: {201: {description: Created}}
 */
const thread = async (req) => {
  const interest = await ScheduleInterest.findOne({ _id: req.params.iid, schedule: req.params.id }).populate("schedule", "owner");
  if (!interest) throw bad("Conversation not found", 404);
  const isOwner = same(interest.schedule.owner, req.user._id);
  if (!isOwner && !same(interest.passenger, req.user._id)) throw bad("Not your conversation", 403);
  return { interest, isOwner };
};

router.get("/:id/interests/:iid/messages", wrap(async (req, res) => {
  const { interest } = await thread(req);
  res.json({ messages: await ScheduleMessage.find({ interest: interest._id }).sort("createdAt") });
}));

router.post("/:id/interests/:iid/messages", wrap(async (req, res) => {
  const { interest, isOwner } = await thread(req);
  if (!["pending", "accepted"].includes(interest.status)) throw bad("This conversation is closed", 409);
  const text = String(req.body.text || "").trim().slice(0, 1000);
  if (!text) throw bad("Write a message first");

  const message = await ScheduleMessage.create({ interest: interest._id, schedule: interest.schedule._id, from: req.user._id, text });
  const other = isOwner ? interest.passenger : interest.schedule.owner;
  tell([interest.passenger, interest.schedule.owner], "schedule:message", message);
  // one notification per conversation until it is read, so a busy chat does not spam
  const unread = await Notification.exists({ user: other, type: "schedule_message", "data.interestId": interest.id, read: false });
  if (!unread) notify(other, "schedule_message", `New message from ${req.user.firstName}`, text.slice(0, 80), { scheduleId: String(interest.schedule._id), interestId: interest.id });
  res.status(201).json({ message });
}));

export default router;