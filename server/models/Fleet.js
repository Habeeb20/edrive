// server/models/Fleet.js : trucks, rentals and rental chat
import mongoose from "mongoose";

const { Schema } = mongoose;
const ref = (model, extra = {}) => ({ type: Schema.Types.ObjectId, ref: model, ...extra });

export const TRUCK_CATEGORIES = [
  "pickup", "mini-van", "box-truck", "flatbed", "tipper", "refrigerated", "tanker",
  "tow-truck", "trailer", "cement-mixer", "crane", "car-carrier", "other",
];
export const TRUCK_FEATURES = ["GPS tracking", "Tail lift", "Air conditioning", "Dash cam", "Ramp", "Tarpaulin", "Roof rack", "Power steering"];

/* --------------------------------- Truck ---------------------------------- */
const truckSchema = new Schema({
  owner: ref("User", { required: true, index: true }),
  title: { type: String, required: true, trim: true, maxlength: 80 },
  category: { type: String, enum: TRUCK_CATEGORIES, required: true, index: true },
  make: String, model: String, year: Number,
  plateNumber: { type: String, required: true, uppercase: true, trim: true }, // hidden from renters until a booking is approved
  capacityTonnes: { type: Number, min: 0 },
  transmission: { type: String, enum: ["manual", "automatic"] },
  fuel: { type: String, enum: ["diesel", "petrol", "gas", "electric"] },
  features: [String],
  description: { type: String, maxlength: 1000 },
  photos: [String],
  registrationDoc: String, // for admin review only

  pricePerDay: { type: Number, required: true, min: 1000 },
  weeklyDiscountPct: { type: Number, default: 0, min: 0, max: 50 }, // applied from 7 days
  securityDeposit: { type: Number, default: 0, min: 0 },
  driverAvailable: { type: Boolean, default: false },               // owner can supply a driver
  driverFeePerDay: { type: Number, default: 0, min: 0 },
  instantBook: { type: Boolean, default: false },                   // skip owner approval
  minDays: { type: Number, default: 1, min: 1 },
  maxDays: { type: Number, default: 30, min: 1 },

  location: { state: String, city: String, address: String },
  blocked: [{ start: Date, end: Date, note: String }],              // dates the owner is unavailable

  status: { type: String, enum: ["pending", "active", "paused", "rejected", "removed"], default: "pending", index: true },
  adminNote: String,
  rating: { type: Number, default: 0 }, reviews: { type: Number, default: 0 }, completedRentals: { type: Number, default: 0 },
}, { timestamps: true });
truckSchema.index({ status: 1, category: 1, "location.state": 1 });
export const Truck = mongoose.model("Truck", truckSchema);

/* --------------------------------- Rental --------------------------------- */
const rentalSchema = new Schema({
  truck: ref("Truck", { required: true, index: true }),
  owner: ref("User", { required: true, index: true }),
  renter: ref("User", { required: true, index: true }),
  // Snapshot, so later edits to the listing never change an existing booking
  truckSnapshot: { title: String, category: String, photo: String, pricePerDay: Number },

  start: { type: Date, required: true }, // dates are whole days (UTC midnight), both inclusive
  end: { type: Date, required: true },
  withDriver: { type: Boolean, default: false },
  purpose: { type: String, maxlength: 500 },

  pricing: { rate: Number, days: Number, subtotal: Number, discount: Number, driverFee: Number, total: Number, deposit: Number },
  paymentMethod: { type: String, enum: ["cash", "transfer"], default: "transfer" },
  paymentStatus: { type: String, enum: ["pending", "paid"], default: "pending" },
  depositStatus: { type: String, enum: ["none", "held", "returned", "partial"], default: "none" },
  depositDeduction: { type: Number, default: 0 },

  status: { type: String, enum: ["requested", "approved", "active", "returned", "completed", "cancelled", "declined"], default: "requested", index: true },
  declineReason: String, cancelledBy: { type: String, enum: ["renter", "owner", null], default: null }, cancellationReason: String,

  handoverAt: Date, returnedAt: Date, lateDays: { type: Number, default: 0 }, lateFee: { type: Number, default: 0 }, closingNote: String,

  truckRating: { type: Number, min: 1, max: 5 }, truckReview: String,   // renter rates the truck and owner
  renterRating: { type: Number, min: 1, max: 5 }, renterReview: String, // owner rates the renter

  timeline: [{ status: String, at: { type: Date, default: Date.now }, by: ref("User") }],
}, { timestamps: true });
rentalSchema.index({ truck: 1, start: 1, end: 1 });
export const Rental = mongoose.model("Rental", rentalSchema);

/* ------------------------------ Rental chat -------------------------------- */
export const RentalMessage = mongoose.model("RentalMessage", new Schema({
  rental: ref("Rental", { index: true }), from: ref("User"), text: { type: String, maxlength: 1000 },
}, { timestamps: true }));