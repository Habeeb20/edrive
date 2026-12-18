// // server/services/commission.js
// import Ride from "../models/Ride.js";
// import { Setting, Invoice } from "../models/Commission.js";

// const HOUR = 60 * 60 * 1000;
// const WAT = HOUR; // Lagos is UTC+1, no daylight saving
// const WEEK = 7 * 24 * HOUR;

// /** Monday 00:00 to next Monday 00:00 (Lagos time) for the week containing `date`. */
// export const weekRange = (date = new Date()) => {
//   const local = new Date(date.getTime() + WAT);
//   const sinceMonday = (local.getUTCDay() + 6) % 7;
//   const start = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - sinceMonday) - WAT;
//   return { start: new Date(start), end: new Date(start + WEEK) };
// };

// export const getSettings = () =>
//   Setting.findOneAndUpdate({ _id: "global" }, {}, { upsert: true, new: true, setDefaultsOnInsert: true });

// /**
//  * Builds or refreshes invoices for one week from completed rides.
//  * - Open week: always uses the admin's current rate.
//  * - Closed week: keeps the rate it was first created with.
//  * - Invoices already under review, paid or waived are never touched.
//  */
// export const syncWeek = async (start) => {
//   const { end } = weekRange(start);
//   const isCurrent = start.getTime() === weekRange().start.getTime();
//   const settings = await getSettings();

//   const groups = await Ride.aggregate([
//     { $match: { status: "completed", driver: { $ne: null }, rideEndTime: { $gte: start, $lt: end } } },
//     { $group: { _id: "$driver", rides: { $sum: 1 }, gross: { $sum: "$finalPrice" } } },
//   ]);

//   for (const g of groups) {
//     const existing = await Invoice.findOne({ driver: g._id, weekStart: start });
//     if (existing && existing.status !== "unpaid") continue;

//     const rate = isCurrent ? settings.commissionRate : existing?.rate ?? settings.commissionRate;
//     await Invoice.updateOne(
//       { driver: g._id, weekStart: start },
//       {
//         $set: { weekEnd: end, rides: g.rides, gross: g.gross, rate, amountDue: Math.round((g.gross * rate) / 100) },
//         $setOnInsert: { status: "unpaid" },
//       },
//       { upsert: true }
//     );
//   }
// };

// /** Syncs the current week and the previous `weeks - 1` weeks. */
// export const syncRecent = async (weeks = 4) => {
//   const current = weekRange().start.getTime();
//   for (let i = 0; i < weeks; i++) await syncWeek(new Date(current - i * WEEK));
// };











// server/services/commission.js
import Ride from "../models/Ride.js";
import { Setting, Invoice } from "../models/Commission.js";

const HOUR = 60 * 60 * 1000;
const WAT = HOUR; // Lagos is UTC+1, no daylight saving
const WEEK = 7 * 24 * HOUR;

/** Monday 00:00 to next Monday 00:00 (Lagos time) for the week containing `date`. */
export const weekRange = (date = new Date()) => {
  const local = new Date(date.getTime() + WAT);
  const sinceMonday = (local.getUTCDay() + 6) % 7;
  const start = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - sinceMonday) - WAT;
  return { start: new Date(start), end: new Date(start + WEEK) };
};

export const getSettings = () =>
  Setting.findOneAndUpdate({ _id: "global" }, {}, { upsert: true, new: true, setDefaultsOnInsert: true });

/** What a driver pays on a STUDENT ride: the admin's student rate, never higher than the normal rate. Empty = same as normal. */
export const effectiveStudentRate = (settings) => Math.min(settings.studentCommissionRate ?? settings.commissionRate, settings.commissionRate);

/**
 * Builds or refreshes invoices for one week from completed rides.
 * - Normal rides are charged at the normal rate, student rides at the student rate.
 * - Open week: always uses the admin's current rates.
 * - Closed week: keeps the rates it was first created with.
 * - Invoices already under review, paid or waived are never touched.
 */
export const syncWeek = async (start) => {
  const { end } = weekRange(start);
  const isCurrent = start.getTime() === weekRange().start.getTime();
  const settings = await getSettings();

  const groups = await Ride.aggregate([
    { $match: { status: "completed", driver: { $ne: null }, rideEndTime: { $gte: start, $lt: end } } },
    { $group: { _id: { driver: "$driver", student: { $eq: ["$isStudent", true] } }, rides: { $sum: 1 }, gross: { $sum: "$finalPrice" } } },
  ]);

  const perDriver = new Map(); // fold the two groups (normal / student) into one row per driver
  for (const g of groups) {
    const key = String(g._id.driver);
    const row = perDriver.get(key) || { driver: g._id.driver, rides: 0, gross: 0, studentRides: 0, studentGross: 0 };
    if (g._id.student) { row.studentRides += g.rides; row.studentGross += g.gross; } else { row.rides += g.rides; row.gross += g.gross; }
    perDriver.set(key, row);
  }

  for (const d of perDriver.values()) {
    const existing = await Invoice.findOne({ driver: d.driver, weekStart: start });
    if (existing && existing.status !== "unpaid") continue;

    const rate = isCurrent ? settings.commissionRate : existing?.rate ?? settings.commissionRate;
    const studentRate = Math.min(isCurrent ? effectiveStudentRate(settings) : existing?.studentRate ?? effectiveStudentRate(settings), rate);
    await Invoice.updateOne(
      { driver: d.driver, weekStart: start },
      {
        $set: {
          weekEnd: end, rides: d.rides + d.studentRides, gross: d.gross + d.studentGross,
          studentRides: d.studentRides, studentGross: d.studentGross, rate, studentRate,
          amountDue: Math.round((d.gross * rate + d.studentGross * studentRate) / 100),
        },
        $setOnInsert: { status: "unpaid" },
      },
      { upsert: true }
    );
  }
};

/** Syncs the current week and the previous `weeks - 1` weeks. */
export const syncRecent = async (weeks = 4) => {
  const current = weekRange().start.getTime();
  for (let i = 0; i < weeks; i++) await syncWeek(new Date(current - i * WEEK));
};