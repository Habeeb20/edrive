// server/routes/notifications.js
import { Router } from "express";
import { Notification } from "../models/Misc.js";
import { protect } from "../middleware/index.js";
const r = Router(); r.use(protect);
r.get("/", async (req, res) => res.json({ notifications: await Notification.find({ user: req.user._id }).sort("-createdAt").limit(50), unread: await Notification.countDocuments({ user: req.user._id, read: false }) }));
r.patch("/read", async (req, res) => { await Notification.updateMany({ user: req.user._id, read: false }, { read: true }); res.json({ message: "ok" }); });
export default r;