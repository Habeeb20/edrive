// server/services/rental.js : dates, pricing and availability for truck rentals
import { Rental } from "../models/Fleet.js";

const DAY = 86400000;
const WAT = 3600000; // Lagos is UTC+1

export const bad = (message, status = 400) => Object.assign(new Error(message), { status });

/** Today's date in Lagos, as UTC midnight. */
export const today = () => {
  const n = new Date(Date.now() + WAT);
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
};

/** "2026-12-20" -> Date at UTC midnight. */
export const parseDay = (s) => {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s || "") ? new Date(`${s}T00:00:00.000Z`) : null;
  if (!d || Number.isNaN(d.getTime())) throw bad("Dates must look like YYYY-MM-DD");
  return d;
};

export const countDays = (start, end) => Math.round((end - start) / DAY) + 1;
export const overlaps = (aStart, aEnd, bStart, bEnd) => aStart <= bEnd && aEnd >= bStart;

/** Checks the window against the truck's rules and returns the number of days. */
export const validateWindow = (truck, start, end) => {
  if (start < today()) throw bad("Start date cannot be in the past");
  if (end < start) throw bad("End date must be on or after the start date");
  const days = countDays(start, end);
  if (days < truck.minDays || days > truck.maxDays) throw bad(`Rentals for this truck run ${truck.minDays} to ${truck.maxDays} days`);
  return days;
};

export const priceRental = (truck, days, withDriver) => {
  const subtotal = truck.pricePerDay * days;
  const discount = days >= 7 ? Math.round((subtotal * truck.weeklyDiscountPct) / 100) : 0;
  const driverFee = withDriver ? truck.driverFeePerDay * days : 0;
  return { rate: truck.pricePerDay, days, subtotal, discount, driverFee, deposit: truck.securityDeposit, total: subtotal - discount + driverFee };
};

/** Free of owner-blocked dates and of any approved / active rental. */
export const isAvailable = async (truck, start, end, exceptRentalId) => {
  if (truck.blocked.some((b) => overlaps(b.start, b.end, start, end))) return false;
  const clash = await Rental.exists({
    truck: truck._id, status: { $in: ["approved", "active"] }, start: { $lte: end }, end: { $gte: start },
    ...(exceptRentalId && { _id: { $ne: exceptRentalId } }),
  });
  return !clash;
};