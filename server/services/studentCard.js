// server/services/studentCard.js : checks a student card on the student platform, and prices a student ride.
// Needs in server/.env:  STUDENT_API_URL=https://<the student platform host>   (we call {STUDENT_API_URL}/api/v1/card/{cardNumber}/user)
//                        STUDENT_API_KEY=...  (optional: sent as a Bearer token if the platform requires one)

import { getSettings } from "./commission.js";

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const CARD = /^\d{12}$/;
const TTL = 5 * 60 * 1000;
const cache = new Map(); // cardNumber -> { at, result }: a card is checked at most once every 5 minutes

/** "+2348166489562" and "08166489562" both become "08166489562". */
export const normalisePhone = (p = "") => {
  const d = String(p).replace(/\D/g, "");
  return d.startsWith("234") ? `0${d.slice(3)}` : d;
};

/**
 * Returns { valid, reason?, student? }. Throws only when the card number is malformed or the student platform cannot be reached.
 * A card is valid when it is active, not expired, paid for and its identity check passed.
 */
export const lookupCard = async (cardNumber, { fresh = false } = {}) => {
  if (!CARD.test(cardNumber || "")) throw bad("A student card number has 12 digits");
  const hit = cache.get(cardNumber);
  if (!fresh && hit && Date.now() - hit.at < TTL) return hit.result;

  const base = (process.env.STUDENT_API_URL || "").replace(/\/$/, "");
  if (!base) throw bad("Student verification is not set up yet", 503);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  let res;
  try {
    res = await fetch(`${base}/api/v1/card/${cardNumber}/user`, {
      signal: ctrl.signal,
      headers: { Accept: "application/json", ...(process.env.STUDENT_API_KEY && { Authorization: `Bearer ${process.env.STUDENT_API_KEY}` }) },
    });
  } catch(e) {
    console.log(e)
  }
  finally { clearTimeout(timer); }

  const remember = (result) => { cache.set(cardNumber, { at: Date.now(), result }); return result; };
  const body = await res.json().catch(() => null);
  if (res.status === 404 || !body?.success) return remember({ valid: false, reason: "We could not find that student card" });

  const { card = {}, user = {} } = body;
  const reason =
    !body.cardActive || card.status !== "active" ? "This student card is not active"
    : card.expiresAt && new Date(card.expiresAt) < new Date() ? "This student card has expired"
    : user.status && user.status !== "active" ? "This student account is not active"
    : card.payment?.status && card.payment.status !== "success" ? "This student card has not been paid for"
    : card.liveness?.status && card.liveness.status !== "passed" ? "The identity check on this card is not complete"
    : null;

  const holder = card.holder || {};
  return remember({
    valid: !reason, reason: reason || undefined,
    student: {
      cardNumber, cardId: card._id,
      fullName: holder.fullName || user.fullName || `${user.firstName || ""} ${user.lastName || ""}`.trim(),
      institution: holder.institution || user.institution, department: holder.department || user.department,
      matricNumber: holder.matricNumber || user.matricNumber, level: holder.level || user.level, graduationYear: user.graduationYear,
      photo: user.profilePhoto?.url, expiresAt: card.expiresAt,
      phone: user.phone, // used only to compare with the rider's phone, never sent to the app
    },
  });
};

/** What the app may see: the card number is masked, the phone and email never leave the server. */
export const publicStudent = (s) => ({
  cardLast4: s.cardNumber.slice(-4), cardNumberMasked: `•••• •••• ${s.cardNumber.slice(-4)}`,
  fullName: s.fullName, institution: s.institution, department: s.department, matricNumber: s.matricNumber, level: s.level,
  graduationYear: s.graduationYear, photo: s.photo, expiresAt: s.expiresAt, phoneMatches: s.phoneMatches,
});

/** The admin's percentage comes off the normal distance fare. The student fare is rounded to a whole ₦10, like normal fares. */
export const studentPricing = (normalFare, pct) => {
  const fare = Math.max(0, Math.round((normalFare * (1 - pct / 100)) / 10) * 10);
  return { normalFare, discountPct: pct, discountAmount: normalFare - fare, fare };
};

/** For booking: re-check the linked card RIGHT NOW, then price the ride. Returns { pricing, snapshot }. */
export const studentFor = async (user, normalFare) => {
  const link = user.student;
  console.log(link)
  if (!link?.cardNumber) throw bad("Verify your student card first", 403);
  const result = await lookupCard(link.cardNumber);
  if (!result.valid) throw bad(result.reason, 403);
  const settings = await getSettings();
  const pricing = studentPricing(normalFare, settings.studentDiscountPct);
  return {
    pricing,
    snapshot: { // kept on the ride, so the driver and the history always show who rode and what was saved
      cardLast4: link.cardNumber.slice(-4), fullName: link.fullName, institution: link.institution, department: link.department,
      matricNumber: link.matricNumber, level: link.level, photo: link.photo, expiresAt: link.expiresAt,
      discountPct: pricing.discountPct, discountAmount: pricing.discountAmount, phoneMatches: link.phoneMatches,
    },
  };
};