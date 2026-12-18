// server/routes/overview.js : one endpoint that feeds the Overview dashboard for every role.
// GET /overview?days=30  ->  KPIs, daily series and breakdowns for the logged-in user's role.
import { Router } from "express";
import User from "../models/User.js";
import Ride from "../models/Ride.js";
import { Truck, Rental } from "../models/Fleet.js";
import { Invoice } from "../models/Commission.js";
import { protect } from "../middleware/index.js";
import { online } from "../socket/index.js";
import { getSettings, weekRange, effectiveStudentRate } from "../services/commission.js";

const router = Router();
router.use(protect);

/* ------------------------------ small helpers ------------------------------ */
const DAY = 86400000, TZ = "Africa/Lagos";
const lagosDay = (t) => new Date(t + 3600000).toISOString().slice(0, 10);
const daysList = (n) => Array.from({ length: n }, (_, i) => lagosDay(Date.now() - (n - 1 - i) * DAY));
const dayOf = (field) => ({ $dateToString: { format: "%Y-%m-%d", date: field, timezone: TZ } });
const done = { $eq: ["$status", "completed"] };
const count = (cond) => ({ $sum: { $cond: [cond, 1, 0] } });
const sumIf = (cond, field) => ({ $sum: { $cond: [cond, field, 0] } });
const first = (rows) => rows[0] || {};
const RENTAL_REVENUE = ["approved", "active", "returned", "completed"];

/** One point per day; each part is [rows grouped by day, { outputKey: rowKey }]. Missing days are filled with 0. */
const timeline = (n, ...parts) =>
  daysList(n).map((date) => {
    const point = { date };
    for (const [rows, keys] of parts) {
      const row = rows.find((r) => r._id === date);
      for (const [out, from] of Object.entries(keys)) point[out] = row?.[from] || 0;
    }
    return point;
  });

const short = (s = "") => (s.length > 28 ? `${s.slice(0, 26)}…` : s);

/* ----------------------- blocks shared by every role ----------------------- */
/** Truck rental activity: trucks I listed, requests waiting, money in and out. */
const truckBlock = async (id, since) => {
  const [fleet, waiting, income, spend, incomeByDay] = await Promise.all([
    Truck.aggregate([{ $match: { owner: id, status: { $ne: "removed" } } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    Rental.countDocuments({ owner: id, status: "requested" }),
    Rental.aggregate([{ $match: { owner: id, status: { $in: ["active", "returned", "completed"] }, createdAt: { $gte: since } } }, { $group: { _id: null, income: { $sum: "$pricing.total" }, n: { $sum: 1 } } }]),
    Rental.aggregate([{ $match: { renter: id, status: { $in: RENTAL_REVENUE }, createdAt: { $gte: since } } }, { $group: { _id: null, spend: { $sum: "$pricing.total" }, n: { $sum: 1 } } }]),
    Rental.aggregate([{ $match: { owner: id, status: { $in: ["active", "returned", "completed"] }, createdAt: { $gte: since } } }, { $group: { _id: dayOf("$createdAt"), income: { $sum: "$pricing.total" } } }]),
  ]);
  const byStatus = Object.fromEntries(fleet.map((f) => [f._id, f.n]));
  return {
    listed: fleet.reduce((a, f) => a + f.n, 0), live: byStatus.active || 0, inReview: byStatus.pending || 0,
    waiting, income: first(income).income || 0, rentedOut: first(income).n || 0,
    spend: first(spend).spend || 0, rentedIn: first(spend).n || 0, incomeByDay,
  };
};

/** The latest rides and truck rentals, merged into one feed. */
const recentActivity = async (id, rideField) => {
  const [rides, rentals] = await Promise.all([
    Ride.find({ [rideField]: id }).sort("-createdAt").limit(6).select("pickupAddress destinationAddress status finalPrice calculatedPrice createdAt serviceType").lean(),
    Rental.find({ $or: [{ renter: id }, { owner: id }] }).sort("-createdAt").limit(4).select("truckSnapshot status pricing renter createdAt").lean(),
  ]);
  return [
    ...rides.map((r) => ({ kind: r.serviceType === "airport" ? "airport" : "ride", title: `${short(r.pickupAddress)} to ${short(r.destinationAddress)}`, status: r.status, amount: r.finalPrice ?? r.calculatedPrice, at: r.createdAt })),
    ...rentals.map((r) => ({ kind: String(r.renter) === String(id) ? "rental-in" : "rental-out", title: r.truckSnapshot?.title, status: r.status, amount: r.pricing?.total, at: r.createdAt })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 8);
};

/* ---------------------------------- client --------------------------------- */
const clientOverview = async (u, days, since) => {
  const mine = { client: u._id }, finished = { ...mine, status: "completed" };
  const [totals, byDay, byService, byPay, rentalByDay, referrals, truck, recent] = await Promise.all([
    Ride.aggregate([{ $match: mine }, { $group: { _id: null, rides: { $sum: 1 }, completed: count(done), cancelled: count({ $eq: ["$status", "cancelled"] }), spent: sumIf(done, "$finalPrice"), km: sumIf(done, "$distance"), airport: count({ $and: [done, { $eq: ["$serviceType", "airport"] }] }) } }]),
    Ride.aggregate([{ $match: { ...finished, rideEndTime: { $gte: since } } }, { $group: { _id: dayOf("$rideEndTime"), rides: { $sum: 1 }, spend: { $sum: "$finalPrice" } } }]),
    Ride.aggregate([{ $match: finished }, { $group: { _id: "$serviceType", value: { $sum: 1 } } }]),
    Ride.aggregate([{ $match: finished }, { $group: { _id: "$paymentMethod", value: { $sum: 1 } } }]),
    Rental.aggregate([{ $match: { renter: u._id, status: { $in: RENTAL_REVENUE }, createdAt: { $gte: since } } }, { $group: { _id: dayOf("$createdAt"), spend: { $sum: "$pricing.total" } } }]),
    User.countDocuments({ referredBy: u._id, emailVerified: true }),
    truckBlock(u._id, since),
    recentActivity(u._id, "client"),
  ]);
  const t = first(totals);
  return {
    totals: { rides: t.rides || 0, completed: t.completed || 0, cancelled: t.cancelled || 0, spent: t.spent || 0, km: Math.round(t.km || 0), airport: t.airport || 0 },
    series: timeline(days, [byDay, { rides: "rides", rideSpend: "spend" }], [rentalByDay, { rentalSpend: "spend" }]),
    byService: byService.map((s) => ({ name: s._id === "airport" ? "Airport pickups" : "City rides", value: s.value })),
    byPayment: byPay.map((p) => ({ name: p._id, value: p.value })),
    profile: { rating: u.ratings, loyaltyPoints: u.loyaltyPoints, referrals, referralCode: u.referralCode },
    truck, recent,
  };
};

/* ---------------------------------- driver --------------------------------- */
const driverOverview = async (u, days, since) => {
  const mine = { driver: u._id }, finished = { ...mine, status: "completed" };
  const { start, end } = weekRange();
  const [totals, byDay, byService, stars, offers, week, settings, overdue, truck, recent] = await Promise.all([
    Ride.aggregate([{ $match: mine }, { $group: { _id: null, trips: count(done), earnings: sumIf(done, "$finalPrice"), km: sumIf(done, "$distance"), airport: count({ $and: [done, { $eq: ["$serviceType", "airport"] }] }), cancelled: count({ $eq: ["$status", "cancelled"] }) } }]),
    Ride.aggregate([{ $match: { ...finished, rideEndTime: { $gte: since } } }, { $group: { _id: dayOf("$rideEndTime"), trips: { $sum: 1 }, earnings: { $sum: "$finalPrice" } } }]),
    Ride.aggregate([{ $match: finished }, { $group: { _id: "$serviceType", value: { $sum: "$finalPrice" } } }]),
    Ride.aggregate([{ $match: { ...mine, driverRating: { $gte: 1 } } }, { $group: { _id: "$driverRating", n: { $sum: 1 } } }]),
    Ride.aggregate([{ $match: { "driverInteractions.driverId": u._id } }, { $unwind: "$driverInteractions" }, { $match: { "driverInteractions.driverId": u._id } }, { $group: { _id: "$driverInteractions.action", n: { $sum: 1 } } }]),
    Ride.aggregate([{ $match: { ...finished, rideEndTime: { $gte: start, $lt: end } } }, { $group: { _id: null, rides: { $sum: 1 }, gross: { $sum: "$finalPrice" }, studentGross: sumIf({ $eq: ["$isStudent", true] }, "$finalPrice") } }]),
    getSettings(),
    Invoice.aggregate([{ $match: { driver: u._id, status: "unpaid", weekEnd: { $lte: new Date() } } }, { $group: { _id: null, n: { $sum: "$amountDue" } } }]),
    truckBlock(u._id, since),
    recentActivity(u._id, "driver"),
  ]);
  const t = first(totals), o = Object.fromEntries(offers.map((x) => [x._id, x.n]));
  const responded = (o.accepted || 0) + (o.negotiated || 0) + (o.rejected || 0);
  const ratingCount = stars.reduce((a, s) => a + s.n, 0);
  const gross = first(week).gross || 0, studentGross = first(week).studentGross || 0;
  return {
    totals: { trips: t.trips || 0, earnings: t.earnings || 0, km: Math.round(t.km || 0), airport: t.airport || 0, cancelled: t.cancelled || 0 },
    series: timeline(days, [byDay, { trips: "trips", earnings: "earnings" }]),
    byService: byService.map((s) => ({ name: s._id === "airport" ? "Airport pickups" : "City rides", value: s.value })),
    ratings: [1, 2, 3, 4, 5].map((s) => ({ stars: `${s}★`, count: stars.find((x) => x._id === s)?.n || 0 })),
    rating: u.ratings, ratingCount,
    offers: { accepted: o.accepted || 0, negotiated: o.negotiated || 0, rejected: o.rejected || 0 },
    acceptance: responded ? Math.round((((o.accepted || 0) + (o.negotiated || 0)) / responded) * 100) : null,
    commission: { rate: settings.commissionRate, weekRides: first(week).rides || 0, weekGross: gross, weekDue: Math.round(((gross - studentGross) * settings.commissionRate + studentGross * effectiveStudentRate(settings)) / 100), overdue: first(overdue).n || 0 },
    status: { online: online.has(String(u._id)), forcedOffline: u.forcedOffline, offlineReason: u.offlineReason, approvedTypes: u.rideTypeRequest?.status === "approved" ? u.rideTypeRequest.approvedTypes : [], verified: u.verified },
    truck, recent,
  };
};

/* ----------------------------------- agent --------------------------------- */
// An agent's drivers are the drivers who signed up with the agent's referral code.
const agentOverview = async (u, days, since) => {
  const drivers = await User.find({ referredBy: u._id, role: "driver", isDeleted: false })
    .select("firstName lastName profilePicture ratings verified rideTypeRequest.status createdAt").lean();
  const ids = drivers.map((d) => d._id), finished = { driver: { $in: ids }, status: "completed", rideEndTime: { $gte: since } };
  const [perDriver, byDay, joined, referrals, truck, recent] = await Promise.all([
    Ride.aggregate([{ $match: finished }, { $group: { _id: "$driver", trips: { $sum: 1 }, earnings: { $sum: "$finalPrice" } } }]),
    Ride.aggregate([{ $match: finished }, { $group: { _id: dayOf("$rideEndTime"), trips: { $sum: 1 }, earnings: { $sum: "$finalPrice" } } }]),
    User.aggregate([{ $match: { referredBy: u._id, createdAt: { $gte: since } } }, { $group: { _id: dayOf("$createdAt"), drivers: count({ $eq: ["$role", "driver"] }), others: count({ $ne: ["$role", "driver"] }) } }]),
    User.countDocuments({ referredBy: u._id, emailVerified: true }),
    truckBlock(u._id, since),
    recentActivity(u._id, "client"),
  ]);
  const stats = Object.fromEntries(perDriver.map((p) => [String(p._id), p]));
  const board = drivers
    .map((d) => ({ id: d._id, name: `${d.firstName} ${d.lastName}`, picture: d.profilePicture, rating: d.ratings, trips: stats[String(d._id)]?.trips || 0, earnings: stats[String(d._id)]?.earnings || 0, online: online.has(String(d._id)) }))
    .sort((a, b) => b.earnings - a.earnings);
  const approved = drivers.filter((d) => d.rideTypeRequest?.status === "approved").length, pending = drivers.filter((d) => d.rideTypeRequest?.status === "pending").length;
  const rated = drivers.filter((d) => d.ratings > 0);
  return {
    totals: {
      drivers: drivers.length, active: perDriver.length, onlineNow: board.filter((b) => b.online).length, approved, verified: drivers.filter((d) => d.verified).length,
      trips: perDriver.reduce((a, p) => a + p.trips, 0), earnings: perDriver.reduce((a, p) => a + p.earnings, 0),
      avgRating: rated.length ? +(rated.reduce((a, d) => a + d.ratings, 0) / rated.length).toFixed(2) : 0,
    },
    series: timeline(days, [byDay, { trips: "trips", earnings: "earnings" }], [joined, { newDrivers: "drivers" }]),
    status: [{ name: "Approved", value: approved }, { name: "Awaiting approval", value: pending }, { name: "Not submitted", value: drivers.length - approved - pending }],
    top: board.slice(0, 6),
    profile: { loyaltyPoints: u.loyaltyPoints, referrals, referralCode: u.referralCode },
    truck, recent,
  };
};

/* ----------------------------------- admin --------------------------------- */
const adminOverview = async (days, since) => {
  const inRange = { createdAt: { $gte: since } }, finished = { status: "completed", rideEndTime: { $gte: since } };
  const { start } = weekRange();
  const [users, signupRows, rideTotals, byDay, byStatus, byService, rentalDayRows, rentalByStatus, top, pendingTypes, pendingTrucks, inReview, collected, unpaid, accrued, sos, reports, liveRides, searching, liveTrucks] = await Promise.all([
    User.aggregate([{ $match: { isDeleted: false, role: { $ne: "admin" } } }, { $group: { _id: "$role", n: { $sum: 1 } } }]),
    User.aggregate([{ $match: { role: { $ne: "admin" }, ...inRange } }, { $group: { _id: { d: dayOf("$createdAt"), r: "$role" }, n: { $sum: 1 } } }]),
    Ride.aggregate([{ $match: inRange }, { $group: { _id: null, rides: { $sum: 1 }, completed: count(done), cancelled: count({ $eq: ["$status", "cancelled"] }), gmv: sumIf(done, "$finalPrice"), km: sumIf(done, "$distance") } }]),
    Ride.aggregate([{ $match: finished }, { $group: { _id: dayOf("$rideEndTime"), rides: { $sum: 1 }, gmv: { $sum: "$finalPrice" } } }]),
    Ride.aggregate([{ $match: inRange }, { $group: { _id: "$status", value: { $sum: 1 } } }]),
    Ride.aggregate([{ $match: finished }, { $group: { _id: "$serviceType", value: { $sum: "$finalPrice" } } }]),
    Rental.aggregate([{ $match: { status: { $in: RENTAL_REVENUE }, ...inRange } }, { $group: { _id: dayOf("$createdAt"), rentals: { $sum: "$pricing.total" } } }]),
    Rental.aggregate([{ $match: inRange }, { $group: { _id: "$status", value: { $sum: 1 }, gmv: { $sum: "$pricing.total" } } }]),
    Ride.aggregate([{ $match: finished }, { $group: { _id: "$driver", trips: { $sum: 1 }, earnings: { $sum: "$finalPrice" } } }, { $sort: { earnings: -1 } }, { $limit: 5 }]),
    User.countDocuments({ role: "driver", "rideTypeRequest.status": "pending" }),
    Truck.countDocuments({ status: "pending" }),
    Invoice.countDocuments({ status: "review" }),
    Invoice.aggregate([{ $match: { status: "paid", paidAt: { $gte: since } } }, { $group: { _id: null, n: { $sum: "$amountDue" } } }]),
    Invoice.aggregate([{ $match: { status: { $in: ["unpaid", "review"] }, weekEnd: { $lte: new Date() } } }, { $group: { _id: null, n: { $sum: "$amountDue" } } }]),
    Invoice.aggregate([{ $match: { weekStart: start } }, { $group: { _id: null, n: { $sum: "$amountDue" } } }]),
    Ride.aggregate([{ $match: { "sosEvents.at": { $gte: since } } }, { $project: { n: { $size: "$sosEvents" } } }, { $group: { _id: null, n: { $sum: "$n" } } }]),
    Ride.aggregate([{ $unwind: "$reports" }, { $match: { "reports.status": "pending" } }, { $count: "n" }]),
    Ride.countDocuments({ status: { $in: ["assigned", "in_progress"] } }),
    Ride.countDocuments({ status: { $in: ["pending", "negotiating"] } }),
    Truck.countDocuments({ status: "active" }),
  ]);

  const byRole = Object.fromEntries(users.map((x) => [x._id, x.n]));
  const pick = (d, r) => signupRows.find((s) => s._id.d === d && s._id.r === r)?.n || 0;
  const names = Object.fromEntries((await User.find({ _id: { $in: top.map((t) => t._id) } }).select("firstName lastName").lean()).map((d) => [String(d._id), `${d.firstName} ${d.lastName}`]));
  const t = first(rideTotals);
  const rentalGmv = rentalByStatus.filter((r) => RENTAL_REVENUE.includes(r._id)).reduce((a, r) => a + r.gmv, 0);

  return {
    users: { total: users.reduce((a, x) => a + x.n, 0), clients: byRole.client || 0, drivers: byRole.driver || 0, agents: byRole.agent || 0 },
    rides: { total: t.rides || 0, completed: t.completed || 0, cancelled: t.cancelled || 0, gmv: t.gmv || 0, km: Math.round(t.km || 0), live: liveRides, searching },
    series: timeline(days, [byDay, { rides: "rides", gmv: "gmv" }], [rentalDayRows, { rentals: "rentals" }]),
    signups: daysList(days).map((date) => ({ date, clients: pick(date, "client"), drivers: pick(date, "driver"), agents: pick(date, "agent") })),
    byStatus: byStatus.map((s) => ({ name: s._id, value: s.value })),
    serviceMix: [
      ...byService.map((s) => ({ name: s._id === "airport" ? "Airport pickups" : "City rides", value: s.value })),
      { name: "Truck rentals", value: rentalGmv },
    ].filter((s) => s.value > 0),
    rentalStatus: rentalByStatus.map((r) => ({ name: r._id, value: r.value })),
    topDrivers: top.map((x) => ({ name: names[String(x._id)] || "Driver", trips: x.trips, earnings: x.earnings })),
    commission: { collected: first(collected).n || 0, outstanding: first(unpaid).n || 0, accruedThisWeek: first(accrued).n || 0 },
    fleet: { live: liveTrucks, rentalGmv },
    onlineDrivers: online.size,
    attention: { driverApprovals: pendingTypes, truckApprovals: pendingTrucks, invoicesInReview: inReview, openReports: first(reports).n || 0, sos: first(sos).n || 0 },
  };
};

/**
 * @swagger
 * /overview:
 *   get:
 *     tags: [Overview]
 *     security: [{bearerAuth: []}]
 *     summary: "Role-specific dashboard data (client, driver, agent or admin): KPIs, daily series for the last N days (7, 30 or 90) and breakdowns for charts"
 *     parameters: [{in: query, name: days, schema: {type: integer, enum: [7, 30, 90]}}]
 *     responses: {200: {description: "{ role, days, ...payload }"}}
 */
router.get("/", async (req, res) => {
  try {
    const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    const since = new Date(`${daysList(days)[0]}T00:00:00+01:00`); // midnight Lagos time, `days` days back
    const role = req.user.role;
    const data = role === "admin" ? await adminOverview(days, since)
      : role === "driver" ? await driverOverview(req.user, days, since)
      : role === "agent" ? await agentOverview(req.user, days, since)
      : await clientOverview(req.user, days, since);
    res.json({ role, days, ...data });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

export default router;