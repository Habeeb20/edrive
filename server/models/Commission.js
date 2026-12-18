// // server/models/Commission.js
// import mongoose from "mongoose";

// const { Schema } = mongoose;

// /** Single settings document, edited by the admin. */
// export const Setting = mongoose.model(
//   "Setting",
//   new Schema(
//     {
//       _id: { type: String, default: "global" },
//       commissionRate: { type: Number, default: 10, min: 0, max: 100 }, // % of weekly ride earnings
//       bankName: { type: String, default: "" },
//       accountNumber: { type: String, default: "" },
//       accountName: { type: String, default: "" },
//     },
//     { timestamps: true }
//   )
// );

// /** One invoice per driver per week (Monday to Sunday, Lagos time). */
// const invoiceSchema = new Schema(
//   {
//     driver: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
//     weekStart: { type: Date, required: true },
//     weekEnd: { type: Date, required: true },
//     rides: { type: Number, default: 0 },
//     gross: { type: Number, default: 0 }, // total fares of completed rides
//     rate: { type: Number, required: true }, // % applied
//     amountDue: { type: Number, default: 0 },
//     status: { type: String, enum: ["unpaid", "review", "paid", "waived"], default: "unpaid" },
//     reference: String,
//     receipt: String, // Cloudinary URL
//     submittedAt: Date,
//     paidAt: Date,
//   },
//   { timestamps: true }
// );
// invoiceSchema.index({ driver: 1, weekStart: 1 }, { unique: true });

// export const Invoice = mongoose.model("Invoice", invoiceSchema);





































// server/models/Commission.js
import mongoose from "mongoose";

const { Schema } = mongoose;

/** Single settings document, edited by the admin. */
export const Setting = mongoose.model(
  "Setting",
  new Schema(
    {
      _id: { type: String, default: "global" },
      commissionRate: { type: Number, default: 10, min: 0, max: 100 },
      // Student rides
      studentDiscountPct: { type: Number, default: 10, min: 0, max: 50 },        // % taken off the distance fare for verified students
      studentCommissionRate: { type: Number, default: null, min: 0, max: 100 },   // driver commission on student rides; empty = same as commissionRate, never higher
      studentRequirePhoneMatch: { type: Boolean, default: false },                // card phone must equal the rider's eDrive phone // % of weekly ride earnings
      bankName: { type: String, default: "" },
      accountNumber: { type: String, default: "" },
      accountName: { type: String, default: "" },
    },
    { timestamps: true }
  )
);

/** One invoice per driver per week (Monday to Sunday, Lagos time). */
const invoiceSchema = new Schema(
  {
    driver: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    weekStart: { type: Date, required: true },
    weekEnd: { type: Date, required: true },
    rides: { type: Number, default: 0 },
    gross: { type: Number, default: 0 }, // total fares of completed rides
    rate: { type: Number, required: true }, // % applied to normal rides
    studentRides: { type: Number, default: 0 },
    studentGross: { type: Number, default: 0 },
    studentRate: { type: Number, default: 0 }, // % applied to student rides
    amountDue: { type: Number, default: 0 },
    status: { type: String, enum: ["unpaid", "review", "paid", "waived"], default: "unpaid" },
    reference: String,
    receipt: String, // Cloudinary URL
    submittedAt: Date,
    paidAt: Date,
  },
  { timestamps: true }
);
invoiceSchema.index({ driver: 1, weekStart: 1 }, { unique: true });

export const Invoice = mongoose.model("Invoice", invoiceSchema);