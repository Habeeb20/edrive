import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { protect, allow, upload } from "../middleware/index.js";
import { uploadToCloudinary } from "../config/index.js";
import crypto from "crypto";

const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const isJpeg = (buf) => buf?.[0] === 0xff && buf?.[1] === 0xd8;

const r = Router();
r.use(protect);
const FILES = ["profilePicture", "driverLicense", "achanDocument", "agentIdDocument"].map((name) => ({ name, maxCount: 1 }));
const BOOL = ["interstate", "isACHAN"];
const JSONF = ["location", "carDetails", "emergencyContact", "airportBase", "driverRoles"];
const BLOCKED = ["password", "email", "role", "verified", "loyaltyPoints", "referralCode", "isDeleted", "emailVerified", "livenessVerified"];

/**
 * @swagger
 * /users/me:
 *   get:
 *     tags: [User]
 *     security: [{bearerAuth: []}]
 *     summary: Current user
 *     responses:
 *       200: {description: User}
 */
r.get("/me", (req, res) => res.json({ user: req.user }));

/**
 * @swagger
 * /users/onboarding:
 *   put:
 *     tags: [User]
 *     security: [{bearerAuth: []}]
 *     summary: Complete role-specific profile. Files go to Cloudinary; only URLs are stored.
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               gender: {type: string}
 *               profilePicture: {type: string, format: binary}
 *               driverLicense: {type: string, format: binary}
 *               achanDocument: {type: string, format: binary}
 *               agentIdDocument: {type: string, format: binary}
 *     responses:
 *       200: {description: Profile saved}
 */
r.put("/onboarding", upload.fields(FILES), async (req, res) => {
  try {
    const u = req.user;
    for (const [k, v] of Object.entries(req.body)) {
      if (BLOCKED.includes(k)) continue;
      u[k] = BOOL.includes(k) ? v === "true" : JSONF.includes(k) ? JSON.parse(v) : v;
    }
    for (const [field, [file]] of Object.entries(req.files || {})) u[field] = await uploadToCloudinary(file.buffer, `edrive/${u.role}/${field}`);
    u.onboardingComplete = true;
    await u.save(); res.json({ user: u });
  } catch (e) { res.status(400).json({ message: e.message }); }
});

/**
 * @swagger
 * /users/me:
 *   patch:
 *     tags: [User]
 *     security: [{bearerAuth: []}]
 *     summary: Update profile fields / picture
 *     responses:
 *       200: {description: Updated}
 */
r.put("/me", upload.fields(FILES), async (req, res) => {
  const u = req.user;
  for (const [k, v] of Object.entries(req.body)) if (!BLOCKED.includes(k)) u[k] = BOOL.includes(k) ? v === "true" : JSONF.includes(k) ? JSON.parse(v) : v;
  for (const [f, [file]] of Object.entries(req.files || {})) u[f] = await uploadToCloudinary(file.buffer, `edrive/${u.role}/${f}`);
  await u.save(); res.json({ user: u });
});

/**
 * @swagger
 * /users/change-password:
 *   post:
 *     tags: [User]
 *     security: [{bearerAuth: []}]
 *     summary: Change password
 *     responses:
 *       200: {description: Changed}
 */
r.post("/change-password", async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const u = await User.findById(req.user._id).select("+password");
  if (!(await bcrypt.compare(currentPassword || "", u.password))) return res.status(400).json({ message: "Current password is wrong" });
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/.test(newPassword || "")) return res.status(400).json({ message: "New password is too weak" });
  u.password = await bcrypt.hash(newPassword, 12); await u.save(); res.json({ message: "Password changed" });
});

/**
 * @swagger
 * /users/liveness:
 *   post:
 *     tags: [User]
 *     security: [{bearerAuth: []}]
 *     summary: Submit liveness selfie frames (center, left, right) captured on the device
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema: {type: object, properties: {center: {type: string, format: binary}, left: {type: string, format: binary}, right: {type: string, format: binary}}}
 *     responses:
 *       200: {description: Submitted}
 */

r.post("/liveness", upload.fields(["center", "left", "right"].map((name) => ({ name, maxCount: 1 }))), async (req, res) => {
  const f = req.files || {};
  if (!f.center || !f.left || !f.right) return res.status(400).json({ message: "All three poses are required" });

  const shots = [f.center[0], f.left[0], f.right[0]];
  if (shots.some((s) => !isJpeg(s.buffer) || s.size > 2 * 1024 * 1024))
    return res.status(400).json({ message: "Invalid photos. Please redo the face check." });
  if (new Set(shots.map((s) => sha(s.buffer))).size !== 3)
    return res.status(422).json({ message: "The three photos must be different. Please redo the face check." });

  req.user.livenessImage = await uploadToCloudinary(f.center[0].buffer, "edrive/liveness");
  req.user.livenessVerified = true; await req.user.save();
  res.json({ user: req.user });
});
/**
 * @swagger
 * /users/me:
 *   delete:
 *     tags: [User]
 *     security: [{bearerAuth: []}]
 *     summary: Soft delete account (password required)
 *     responses:
 *       200: {description: Deleted}
 */
r.delete("/me", async (req, res) => {
  const u = await User.findById(req.user._id).select("+password");
  if (!(await bcrypt.compare(req.body.password || "", u.password))) return res.status(400).json({ message: "Wrong password" });
  u.isDeleted = true; u.deletedAt = new Date(); await u.save(); res.json({ message: "Account deleted" });
});

/**
 * @swagger
 * /users/referrals:
 *   get:
 *     tags: [User]
 *     security: [{bearerAuth: []}]
 *     summary: My referral code, points and referred users
 *     responses:
 *       200: {description: Referral data}
 */
r.get("/referrals", async (req, res) => {
  const referred = await User.find({ referredBy: req.user._id, emailVerified: true }).select("firstName lastName role createdAt");
  res.json({ referralCode: req.user.referralCode, loyaltyPoints: req.user.loyaltyPoints, referred });
});

/**
 * @swagger
 * /users:
 *   get:
 *     tags: [Admin]
 *     security: [{bearerAuth: []}]
 *     summary: List users (admin only)
 *     responses:
 *       200: {description: Users}
 */
r.get("/", allow("admin"), async (req, res) => res.json({ users: await User.find({ isDeleted: false, role: { $ne: "admin" } }).sort("-createdAt").limit(200) }));
r.patch("/:id/verify", allow("admin"), async (req, res) => res.json({ user: await User.findByIdAndUpdate(req.params.id, { verified: !!req.body.verified }, { new: true }) }));
export default r;
