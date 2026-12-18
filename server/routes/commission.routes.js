// server/routes/commission.js
import { Router } from "express";
import User from "../models/User.js";
import { Invoice } from "../models/Commission.js";
import { protect, allow, upload } from "../middleware/index.js";
import { uploadToCloudinary } from "../config/index.js";
import { getSettings, syncRecent, weekRange, effectiveStudentRate } from "../services/commission.js";
import { notify } from "../services/notify.js";
import { forceOffline, emitUser } from "../socket/index.js";

const router = Router();
router.use(protect);

const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    res.status(e.status || 400).json({ message: e.message });
  }
};
const fail = (status, message) => Object.assign(new Error(message), { status });
const settingsView = (s) => ({
  commissionRate: s.commissionRate, studentDiscountPct: s.studentDiscountPct, studentCommissionRate: s.studentCommissionRate,
  studentCommissionEffective: effectiveStudentRate(s), studentRequirePhoneMatch: s.studentRequirePhoneMatch, ...bank(s),
});
const bank = (s) => ({ bankName: s.bankName, accountNumber: s.accountNumber, accountName: s.accountName });
const notifyAdmins = async (type, title, body, data) =>
  (await User.find({ role: "admin" }).select("_id")).forEach((a) => notify(a._id, type, title, body, data));

/**
 * @swagger
 * /commission/settings:
 *   get: {tags: [Commission], security: [{bearerAuth: []}], summary: "Commission rate and bank details", responses: {200: {description: OK}}}
 *   put:
 *     tags: [Commission]
 *     security: [{bearerAuth: []}]
 *     summary: "Admin sets the weekly commission % and bank details"
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: {type: object, properties: {commissionRate: {type: number}, studentDiscountPct: {type: number, description: "% off the distance fare for verified students (0 to 50)"}, studentCommissionRate: {type: number, nullable: true, description: "driver commission % on student rides; null = same as commissionRate; cannot exceed it"}, studentRequirePhoneMatch: {type: boolean}, bankName: {type: string}, accountNumber: {type: string}, accountName: {type: string}}}
 *     responses: {200: {description: OK}}
 */
router.get("/settings", wrap(async (_req, res) => {
  const s = await getSettings();
  res.json(settingsView(s));
}));

router.put("/settings", allow("admin"), wrap(async (req, res) => {
  const rate = Number(req.body.commissionRate);
  if (!(rate >= 0 && rate <= 100)) throw fail(400, "Commission rate must be between 0 and 100");
  const { bankName = "", accountNumber = "", accountName = "" } = req.body;
  const discount = req.body.studentDiscountPct === undefined ? undefined : Number(req.body.studentDiscountPct);
  if (discount !== undefined && !(discount >= 0 && discount <= 50)) throw fail(400, "The student discount must be between 0 and 50");
  const raw = req.body.studentCommissionRate;
  const studentRate = raw === undefined ? undefined : raw === null || raw === "" ? null : Number(raw);
  if (studentRate != null && !(studentRate >= 0 && studentRate <= rate)) throw fail(400, `Student commission must be between 0 and the normal rate (${rate}%)`);

  const s = await getSettings();
  s.set({ commissionRate: rate, bankName, accountNumber, accountName });
  if (discount !== undefined) s.studentDiscountPct = discount;
  if (studentRate !== undefined) s.studentCommissionRate = studentRate;
  if (req.body.studentRequirePhoneMatch !== undefined) s.studentRequirePhoneMatch = !!req.body.studentRequirePhoneMatch;
  await s.save();
  res.json(settingsView(s));
}));

/**
 * @swagger
 * /commission/me:
 *   get: {tags: [Commission], security: [{bearerAuth: []}], summary: "Driver: this week's accrual, past invoices, outstanding balance and bank details", responses: {200: {description: OK}}}
 * /commission/{id}/pay:
 *   post:
 *     tags: [Commission]
 *     security: [{bearerAuth: []}]
 *     summary: "Driver submits a transfer reference and optional receipt for a CLOSED week"
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema: {type: object, properties: {reference: {type: string}, receipt: {type: string, format: binary}}}
 *     responses: {200: {description: OK}}
 */
router.get("/me", allow("driver"), wrap(async (req, res) => {
  await syncRecent(2);
  const [settings, invoices] = await Promise.all([
    getSettings(),
    Invoice.find({ driver: req.user._id }).sort("-weekStart").limit(12),
  ]);
  const { start, end } = weekRange();
  const now = new Date();
  const current =
    invoices.find((i) => i.weekStart.getTime() === start.getTime()) ||
    { weekStart: start, weekEnd: end, rides: 0, gross: 0, rate: settings.commissionRate, amountDue: 0, status: "unpaid" };
  const outstanding = invoices.filter((i) => i.status === "unpaid" && i.weekEnd <= now).reduce((sum, i) => sum + i.amountDue, 0);

  res.json({
    rate: settings.commissionRate,
    studentRate: effectiveStudentRate(settings),
    bank: bank(settings),
    forcedOffline: req.user.forcedOffline,
    offlineReason: req.user.offlineReason,
    outstanding,
    current,
    invoices,
  });
}));

router.post("/:id/pay", allow("driver"), upload.single("receipt"), wrap(async (req, res) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, driver: req.user._id });
  if (!invoice) throw fail(404, "Invoice not found");
  if (invoice.status !== "unpaid") throw fail(409, "This invoice is not awaiting payment");
  if (invoice.weekEnd > new Date()) throw fail(409, "You can pay once the week has ended");
  if (!req.body.reference?.trim()) throw fail(400, "Enter your transfer reference");

  invoice.reference = req.body.reference.trim();
  if (req.file) invoice.receipt = await uploadToCloudinary(req.file.buffer, "edrive/receipts");
  invoice.status = "review";
  invoice.submittedAt = new Date();
  await invoice.save();

  notifyAdmins("commission_paid", "Commission payment submitted", `${req.user.firstName} ${req.user.lastName} submitted ₦${invoice.amountDue}`, { invoiceId: invoice.id });
  res.json({ invoice });
}));

/**
 * @swagger
 * /commission/admin:
 *   get: {tags: [Admin], security: [{bearerAuth: []}], summary: "All driver invoices (last 4 weeks). Filter with ?status=", parameters: [{in: query, name: status, schema: {type: string}}], responses: {200: {description: OK}}}
 * /commission/admin/{id}:
 *   patch:
 *     tags: [Admin]
 *     security: [{bearerAuth: []}]
 *     summary: "Mark an invoice paid, unpaid or waived"
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     requestBody: {content: {application/json: {schema: {type: object, properties: {status: {type: string}}}}}}
 *     responses: {200: {description: OK}}
 * /commission/admin/drivers/{id}/offline:
 *   patch:
 *     tags: [Admin]
 *     security: [{bearerAuth: []}]
 *     summary: "Force a driver offline (or allow online again). The driver cannot go online while forced."
 *     parameters: [{in: path, name: id, required: true, schema: {type: string}}]
 *     requestBody: {content: {application/json: {schema: {type: object, properties: {forced: {type: boolean}, reason: {type: string}}}}}}
 *     responses: {200: {description: OK}}
 */
router.get("/admin", allow("admin"), wrap(async (req, res) => {
  await syncRecent(4);
  const filter = req.query.status ? { status: req.query.status } : {};
  const invoices = await Invoice.find(filter)
    .sort("-weekStart")
    .limit(200)
    .populate("driver", "firstName lastName phoneNumber forcedOffline offlineReason");
  res.json({ invoices });
}));

router.patch("/admin/:id", allow("admin"), wrap(async (req, res) => {
  const { status } = req.body;
  if (!["paid", "unpaid", "waived"].includes(status)) throw fail(400, "status must be paid, unpaid or waived");
  const invoice = await Invoice.findByIdAndUpdate(req.params.id, { status, paidAt: status === "paid" ? new Date() : undefined }, { new: true });
  if (!invoice) throw fail(404, "Invoice not found");
  notify(invoice.driver, "commission", `Commission ${status}`, `Your invoice of ₦${invoice.amountDue} was marked ${status}.`, { invoiceId: invoice.id });
  res.json({ invoice });
}));

router.patch("/admin/drivers/:id/offline", allow("admin"), wrap(async (req, res) => {
  const forced = !!req.body.forced;
  const reason = forced ? req.body.reason || "Outstanding weekly commission" : "";
  const driver = await User.findOneAndUpdate({ _id: req.params.id, role: "driver" }, { forcedOffline: forced, offlineReason: reason }, { new: true });
  if (!driver) throw fail(404, "Driver not found");

  if (forced) {
    forceOffline(driver._id, reason);
    notify(driver._id, "forced_offline", "You have been set offline", reason, {});
  } else {
    emitUser(driver._id, "driver:allowed", {});
    notify(driver._id, "forced_offline", "You can go online again", "Your account has been reactivated.", {});
  }
  res.json({ driver });
}));

export default router;