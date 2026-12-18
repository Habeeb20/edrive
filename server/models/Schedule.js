// server/models/Schedule.js : scheduled rides ("I am going to Ikeja at 5pm, 2 seats, ₦1,000 each")
import mongoose from "mongoose";

const { Schema } = mongoose;
const ref = (model, extra = {}) => ({ type: Schema.Types.ObjectId, ref: model, ...extra });

// A place keeps readable lat/lng for the app and a GeoJSON point so the server can search "near me" quickly.
const place = {
  address: { type: String, required: true, trim: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  point: { type: { type: String, enum: ["Point"], default: "Point" }, coordinates: [Number] }, // [lng, lat]
};

/* -------------------------------- Schedule --------------------------------- */
const scheduleSchema = new Schema({
  owner: ref("User", { required: true, index: true }),
  origin: place,
  destination: place,
  departAt: { type: Date, required: true },

  seatsTotal: { type: Number, required: true, min: 1, max: 8 },  // passengers the poster is willing to take
  seatsLeft: { type: Number, required: true, min: 0 },           // never goes below 0: accepting is atomic
  pricePerSeat: { type: Number, required: true, min: 0 },
  vehicle: { type: String, trim: true, maxlength: 80 },
  note: { type: String, trim: true, maxlength: 300 },

  distanceKm: Number, durationMin: Number, polyline: String,     // from one cached route lookup, for the map and ETA

  // open = taking requests | occupied = every seat is taken | in_progress = on the road | completed | cancelled
  status: { type: String, enum: ["open", "occupied", "in_progress", "completed", "cancelled"], default: "open", index: true },
  startedAt: Date, completedAt: Date, cancelReason: String,
}, { timestamps: true });

scheduleSchema.index({ status: 1, departAt: 1 });
scheduleSchema.index({ "origin.point": "2dsphere" });
scheduleSchema.index({ "destination.point": "2dsphere" });
export const Schedule = mongoose.model("Schedule", scheduleSchema);

/* ------------------------------- Interest ---------------------------------- */
// One passenger's request to join a scheduled ride.
const interestSchema = new Schema({
  schedule: ref("Schedule", { required: true, index: true }),
  passenger: ref("User", { required: true, index: true }),
  seats: { type: Number, required: true, min: 1, max: 8 },
  amount: { type: Number, required: true },                      // seats x price per seat, fixed when the request is sent
  message: { type: String, trim: true, maxlength: 300 },
  paymentMethod: { type: String, enum: ["cash", "transfer"], default: "cash" },
  paymentStatus: { type: String, enum: ["pending", "paid"], default: "pending" },
  status: { type: String, enum: ["pending", "accepted", "declined", "withdrawn"], default: "pending", index: true },
  declineReason: String, decidedAt: Date,
}, { timestamps: true });
export const ScheduleInterest = mongoose.model("ScheduleInterest", interestSchema);

/* --------------------------------- Chat ------------------------------------ */
// Private 1:1 chat between the poster and ONE interested person (candidates never see each other).
export const ScheduleMessage = mongoose.model("ScheduleMessage", new Schema({
  interest: ref("ScheduleInterest", { required: true, index: true }),
  schedule: ref("Schedule", { required: true }),
  from: ref("User", { required: true }),
  text: { type: String, maxlength: 1000 },
}, { timestamps: true }));