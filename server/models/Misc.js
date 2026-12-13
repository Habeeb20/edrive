// server/models/Misc.js
import mongoose from "mongoose";
const { Schema } = mongoose;
// TTL cache so repeat lookups never hit Google again
export const GeoCache = mongoose.model("GeoCache", new Schema({ _id: String, value: Schema.Types.Mixed, expiresAt: { type: Date, index: { expires: 0 } } }));
export const Message = mongoose.model("Message", new Schema({ ride: { type: Schema.Types.ObjectId, ref: "Ride", index: true }, from: { type: Schema.Types.ObjectId, ref: "User" }, text: { type: String, maxlength: 1000 } }, { timestamps: true }));
export const Notification = mongoose.model("Notification", new Schema({ user: { type: Schema.Types.ObjectId, ref: "User", index: true }, type: String, title: String, body: String, data: Object, read: { type: Boolean, default: false } }, { timestamps: true }));