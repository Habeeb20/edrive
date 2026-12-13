import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import User from "../models/User.js";
import { sendMail } from "../config/index.js";
const r = Router();
const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const strong = (p) => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/.test(p);
const code = () => String(crypto.randomInt(100000, 999999));
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
const mailOtp = (u, otp) => sendMail(u.email, "Your eDrive code", `<h2>Hi ${u.firstName},</h2><p>Your code is <b style="font-size:24px">${otp}</b>. It expires in 10 minutes.</p>`);

/**
 * @swagger
 * /auth/signup:
 *   post:
 *     tags: [Auth]
 *     summary: Register (client, driver or agent) and email an OTP
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [firstName, lastName, email, role, phoneNumber, password]
 *             properties:
 *               firstName: {type: string}
 *               lastName: {type: string}
 *               email: {type: string}
 *               role: {type: string, enum: [client, driver, agent]}
 *               phoneNumber: {type: string, example: "08012345678"}
 *               password: {type: string}
 *               referralCode: {type: string}
 *     responses:
 *       201: {description: OTP sent}
 *       400: {description: Validation error}
 */
r.post("/signup", async (req, res) => {
  try {
    const { firstName, lastName, email, role, phoneNumber, password, referralCode } = req.body;
    if (!["client", "driver", "agent"].includes(role)) return res.status(400).json({ message: "Invalid role" });
    if (!strong(password || "")) return res.status(400).json({ message: "Password needs 8+ chars with upper, lower, number and symbol" });
    if (await User.findOne({ email: email?.toLowerCase() })) return res.status(400).json({ message: "Email already registered" });
    const referrer = referralCode ? await User.findOne({ referralCode: referralCode.toUpperCase(), isDeleted: false }) : null;
    const otp = code();
    const user = await User.create({ firstName, lastName, email, role, phoneNumber, password: await bcrypt.hash(password, 12),
      otpHash: hash(otp), otpExpires: Date.now() + 10 * 60 * 1000, referredBy: referrer?._id });
    await mailOtp(user, otp);
    res.status(201).json({ message: "OTP sent to your email", email: user.email });
  } catch (e) { res.status(400).json({ message: e.message }); }
});

/**
 * @swagger
 * /auth/verify-email:
 *   post:
 *     tags: [Auth]
 *     summary: Verify email with OTP; returns a JWT and rewards the referrer
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: {type: object, properties: {email: {type: string}, otp: {type: string}}}
 *     responses:
 *       200: {description: Verified}
 */
r.post("/verify-email", async (req, res) => {
  const user = await User.findOne({ email: req.body.email?.toLowerCase() }).select("+otpHash");
  if (!user || user.otpHash !== hash(req.body.otp || "") || user.otpExpires < Date.now()) return res.status(400).json({ message: "Invalid or expired code" });
  if (!user.emailVerified && user.referredBy) await User.findByIdAndUpdate(user.referredBy, { $inc: { loyaltyPoints: +process.env.REFERRAL_POINTS || 50 } });
  user.emailVerified = true; user.otpHash = undefined; user.otpExpires = undefined;
  await user.save();
  res.json({ token: sign(user), user });
});

/**
 * @swagger
 * /auth/resend-otp:
 *   post:
 *     tags: [Auth]
 *     summary: Resend verification OTP
 *     responses:
 *       200: {description: Sent}
 */
r.post("/resend-otp", async (req, res) => {
  const user = await User.findOne({ email: req.body.email?.toLowerCase(), emailVerified: false });
  if (user) { const otp = code(); user.otpHash = hash(otp); user.otpExpires = Date.now() + 600000; await user.save(); await mailOtp(user, otp); }
  res.json({ message: "If the account exists, a new code was sent" });
});

/**
 * @swagger
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Log in with email and password
 *     responses:
 *       200: {description: JWT and user}
 *       403: {description: Email not verified}
 */
r.post("/login", async (req, res) => {
  const user = await User.findOne({ email: req.body.email?.toLowerCase(), isDeleted: false }).select("+password");
  if (!user || !(await bcrypt.compare(req.body.password || "", user.password))) return res.status(400).json({ message: "Wrong email or password" });
  if (!user.emailVerified) return res.status(403).json({ message: "Verify your email first", needsVerification: true });
  res.json({ token: sign(user), user });
});

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Email a password reset OTP
 *     responses:
 *       200: {description: Sent}
 */
r.post("/forgot-password", async (req, res) => {
  const user = await User.findOne({ email: req.body.email?.toLowerCase(), isDeleted: false });
  if (user) { const otp = code(); user.resetHash = hash(otp); user.resetExpires = Date.now() + 600000; await user.save(); await mailOtp(user, otp); }
  res.json({ message: "If the email exists, a reset code was sent" });
});

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Reset password with the emailed OTP
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: {type: object, properties: {email: {type: string}, otp: {type: string}, newPassword: {type: string}}}
 *     responses:
 *       200: {description: Password changed}
 */
r.post("/reset-password", async (req, res) => {
  const { email, otp, newPassword } = req.body;
  if (!strong(newPassword || "")) return res.status(400).json({ message: "Password is too weak" });
  const user = await User.findOne({ email: email?.toLowerCase() }).select("+resetHash +password");
  if (!user || user.resetHash !== hash(otp || "") || user.resetExpires < Date.now()) return res.status(400).json({ message: "Invalid or expired code" });
  user.password = await bcrypt.hash(newPassword, 12); user.resetHash = undefined; user.resetExpires = undefined;
  await user.save(); res.json({ message: "Password updated. You can log in now." });
});
export default r;
