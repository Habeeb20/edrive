// server/services/notify.js
import { Notification } from "../models/Misc.js";
import { emitUser } from "../socket/index.js";
export const notify = async (userId, type, title, body, data = {}) => {
  const n = await Notification.create({ user: userId, type, title, body, data });
  emitUser(userId, "notification", n);
  return n;
};