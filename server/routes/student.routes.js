// server/routes/student.js : student card verification and the student fare quote
import { Router } from "express";
import User from "../models/User.js";
import { protect, allow } from "../middleware/index.js";
import { getQuote } from "../services/geo.js";
import { priceBounds } from "../services/fare.js";
import { getSettings } from "../services/commission.js";
import { lookupCard, normalisePhone, publicStudent, studentFor } from "../services/studentCard.js";

const router = Router();
router.use(protect, allow("client"));

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ message: e.message }); }
};
const point = (p) => ({ lat: Number(p?.lat), lng: Number(p?.lng) });

// 12-digit card numbers could be guessed one after another, so each account gets 5 wrong tries per hour.
const tries = new Map();
const guard = (id) => { const t = tries.get(id); if (t && t.count >= 5 && t.until > Date.now()) throw bad("Too many wrong attempts. Please try again in an hour.", 429); };
const fail = (id, message, status = 400) => { const t = tries.get(id); tries.set(id, { count: (t && t.until > Date.now() ? t.count : 0) + 1, until: Date.now() + 3600000 }); throw bad(message, status); };

/**
 * @swagger
 * /student/verify:
 *   post:
 *     tags: [Student]
 *     security: [{bearerAuth: []}]
 *     summary: "Link a student card. Body: { cardNumber } (12 digits). The card is looked up on the student platform; it must be active, not expired, paid and identity-checked. One card can only belong to one eDrive account. 5 wrong tries per hour."
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: {type: object, required: [cardNumber], properties: {cardNumber: {type: string, example: "597142139716"}}}
 *     responses:
 *       200: {description: "{ linked, valid, student{ fullName, photo, institution, department, matricNumber, level, expiresAt, cardNumberMasked, phoneMatches }, discountPct }"}
 *       400: {description: "Card not found, inactive or expired"}
 *       409: {description: "Card already linked to another account"}
 *       429: {description: "Too many wrong attempts"}
 *   delete:
 *     tags: [Student]
 *     security: [{bearerAuth: []}]
 *     summary: "Unlink my student card"
 *     responses: {200: {description: OK}}
 * /student/me:
 *   get:
 *     tags: [Student]
 *     security: [{bearerAuth: []}]
 *     summary: "My linked student card, re-checked with the student platform (cached 5 minutes), and the current student discount %"
 *     responses: {200: {description: "{ linked, valid, reason, student, discountPct }"}}
 * /student/quote:
 *   post:
 *     tags: [Student]
 *     security: [{bearerAuth: []}]
 *     summary: "Student fare for a trip: the admin's discount % is taken off the normal distance fare. Body: { pickup: {lat,lng}, destination: {lat,lng} }. Returns the normal fare (normalFare), the discount and the student fare (fare) plus the allowed price band for negotiation."
 *     responses: {200: {description: "{ distanceKm, durationMin, polyline, normalFare, discountPct, discountAmount, fare, min, max, isStudent }"}}
 */
router.post("/verify", wrap(async (req, res) => {
  const id = req.user.id;
  guard(id);
  const cardNumber = String(req.body.cardNumber || "").replace(/[\s-]/g, "");

  let result;
  try { result = await lookupCard(cardNumber, { fresh: true }); }
  catch (e) { if (e.status === 400) fail(id, e.message); throw e; }
  if (!result.valid) fail(id, result.reason);

  if (await User.exists({ "student.cardNumber": cardNumber, _id: { $ne: req.user._id } })) fail(id, "This student card is already linked to another eDrive account", 409);

  const settings = await getSettings();
  const cardPhone = normalisePhone(result.student.phone);
  const phoneMatches = !!cardPhone && cardPhone === normalisePhone(req.user.phoneNumber);
  if (settings.studentRequirePhoneMatch && !phoneMatches) fail(id, "The phone number on your student card does not match your eDrive phone number", 403);

  const { phone, ...keep } = result.student;
  req.user.student = { ...keep, phoneMatches, verifiedAt: new Date() };
  await req.user.save();
  tries.delete(id);
  res.json({ linked: true, valid: true, student: publicStudent(req.user.student), discountPct: settings.studentDiscountPct });
}));

router.get("/me", wrap(async (req, res) => {
  const settings = await getSettings(), link = req.user.student;
  if (!link?.cardNumber) return res.json({ linked: false, discountPct: settings.studentDiscountPct });
  const result = await lookupCard(link.cardNumber).catch((e) => ({ valid: false, reason: e.message }));
  res.json({ linked: true, valid: result.valid, reason: result.reason, student: publicStudent(link), discountPct: settings.studentDiscountPct });
}));

router.delete("/me", wrap(async (req, res) => {
  req.user.set("student", undefined);
  await req.user.save();
  res.json({ message: "Student card unlinked" });
}));

router.post("/quote", wrap(async (req, res) => {
  const a = point(req.body.pickup), b = point(req.body.destination);
  if (![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) throw bad("pickup and destination coordinates are required");
  const q = await getQuote(a, b);
  console.log(req.user)
  const { pricing } = await studentFor(req.user, q.fare);
  const { min, max } = priceBounds(pricing.fare);
  res.json({ ...q, fare: pricing.fare, min, max, isStudent: true, normalFare: pricing.normalFare, discountPct: pricing.discountPct, discountAmount: pricing.discountAmount });
}));

export default router;