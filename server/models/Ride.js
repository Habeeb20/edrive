// // server/models/Ride.js
// import mongoose from "mongoose";
// const { Schema } = mongoose;
// const coords = { lat: { type: Number, required: true }, lng: { type: Number, required: true } };
// const rideSchema = new Schema({
//   client: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
//   driver: { type: Schema.Types.ObjectId, ref: "User" },
//   pickupAddress: { type: String, required: true }, destinationAddress: { type: String, required: true },
//   pickupCoordinates: coords, destinationCoordinates: coords,
//   lga: String,
//   calculatedPrice: { type: Number, required: true }, desiredPrice: Number, finalPrice: Number,
//   passengerNum: { type: Number, default: 1, min: 1, max: 8 },
//   distance: { type: Number, required: true }, durationMin: Number, polyline: String,
//   rideOption: { type: String, enum: ["economy", "premium", "shared"], default: "economy" },
//   paymentMethod: { type: String, enum: ["cash", "transfer", "voucher"], default: "cash" },
//   paymentStatus: { type: String, enum: ["none", "awaiting", "paid"], default: "none" },
//   bookingFor: { isForSomeoneElse: { type: Boolean, default: false }, name: String, phoneNumber: String, whoPays: String, relationship: String, picture: String },
//   driverInteractions: [{
//     driverId: { type: Schema.Types.ObjectId, ref: "User", required: true },
//     action: { type: String, enum: ["accepted", "negotiated", "rejected"], required: true },
//     offeredPrice: Number,
//     clientResponse: { type: String, enum: ["pending", "accepted", "declined"], default: "pending" },
//     message: { type: String, trim: true, maxlength: 500 },
//     timestamp: { type: Date, default: Date.now },
//   }],
//   rideStartTime: Date, rideEndTime: Date, rideDuration: Number,
//   clientRating: { type: Number, min: 1, max: 5 }, clientReview: String,   // driver's rating OF the client
//   driverRating: { type: Number, min: 1, max: 5 }, driverReview: String,   // client's rating OF the driver
//   cancelledBy: { type: String, enum: ["client", "driver", null], default: null }, cancellationReason: String,
//   voucherCode: { type: String, trim: true, uppercase: true }, voucherAmount: Number, remainingAfterVoucher: Number,
//   voucherRedemption: { redemptionId: String, amount: Number, redeemedAt: Date },
//   sosEvents: [{ by: { type: Schema.Types.ObjectId, ref: "User" }, lat: Number, lng: Number, at: { type: Date, default: Date.now } }],
//   reports: [{
//     reportedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
//     reportType: { type: String, enum: ["driver", "client"] },
//     reason: { type: String, required: true, trim: true, maxlength: 1000 }, details: { type: String, maxlength: 2000 },
//     evidence: [String],
//     status: { type: String, enum: ["pending", "reviewed", "resolved", "dismissed"], default: "pending" },
//     reviewedBy: { type: Schema.Types.ObjectId, ref: "User" }, resolution: String, createdAt: { type: Date, default: Date.now },
//   }],
//   status: { type: String, enum: ["pending", "negotiating", "assigned", "in_progress", "completed", "cancelled"], default: "pending", index: true },
// }, { timestamps: true });
// export default mongoose.model("Ride", rideSchema);





// server/models/Ride.js
import mongoose from "mongoose";
const { Schema } = mongoose;
const coords = { lat: { type: Number, required: true }, lng: { type: Number, required: true } };
const rideSchema = new Schema({
  client: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  driver: { type: Schema.Types.ObjectId, ref: "User" },
  pickupAddress: { type: String, required: true }, destinationAddress: { type: String, required: true },
  pickupCoordinates: coords, destinationCoordinates: coords,
  lga: String,
  serviceType: { type: String, enum: ["ride", "airport"], default: "ride", index: true },
  airport: { state: String, stateLabel: String, name: String }, // set for airport pickups
  isStudent: { type: Boolean, default: false, index: true },
    normalPrice: Number,
      student: { // snapshot of the verified student card at booking time
    cardLast4: String, fullName: String, institution: String, department: String, matricNumber: String, level: String,
    photo: String, expiresAt: Date, discountPct: Number, discountAmount: Number, phoneMatches: Boolean,
  },
  calculatedPrice: { type: Number, required: true }, desiredPrice: Number, finalPrice: Number,
  passengerNum: { type: Number, default: 1, min: 1, max: 8 },
  distance: { type: Number, required: true }, durationMin: Number, polyline: String,
  rideOption: { type: String, enum: ["economy", "premium", "shared"], default: "economy" },
  paymentMethod: { type: String, enum: ["cash", "transfer", "voucher"], default: "cash" },
  paymentStatus: { type: String, enum: ["none", "awaiting", "paid"], default: "none" },
  bookingFor: { isForSomeoneElse: { type: Boolean, default: false }, name: String, phoneNumber: String, whoPays: String, relationship: String, picture: String },
  driverInteractions: [{
    driverId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, enum: ["accepted", "negotiated", "rejected"], required: true },
    offeredPrice: Number,
    clientResponse: { type: String, enum: ["pending", "accepted", "declined"], default: "pending" },
    message: { type: String, trim: true, maxlength: 500 },
    timestamp: { type: Date, default: Date.now },
  }],
  rideStartTime: Date, rideEndTime: Date, rideDuration: Number,
  clientRating: { type: Number, min: 1, max: 5 }, clientReview: String,   // driver's rating OF the client
  driverRating: { type: Number, min: 1, max: 5 }, driverReview: String,   // client's rating OF the driver
  cancelledBy: { type: String, enum: ["client", "driver", null], default: null }, cancellationReason: String,
  voucherCode: { type: String, trim: true, uppercase: true }, voucherAmount: Number, remainingAfterVoucher: Number,
  voucherRedemption: { redemptionId: String, amount: Number, redeemedAt: Date },
  sosEvents: [{ by: { type: Schema.Types.ObjectId, ref: "User" }, lat: Number, lng: Number, at: { type: Date, default: Date.now } }],
  reports: [{
    reportedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reportType: { type: String, enum: ["driver", "client"] },
    reason: { type: String, required: true, trim: true, maxlength: 1000 }, details: { type: String, maxlength: 2000 },
    evidence: [String],
    status: { type: String, enum: ["pending", "reviewed", "resolved", "dismissed"], default: "pending" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" }, resolution: String, createdAt: { type: Date, default: Date.now },
  }],
  status: { type: String, enum: ["pending", "negotiating", "assigned", "in_progress", "completed", "cancelled"], default: "pending", index: true },
}, { timestamps: true });
export default mongoose.model("Ride", rideSchema);

































