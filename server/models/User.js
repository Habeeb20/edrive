import mongoose from "mongoose";
import slugify from "slugify";
const need = (role) => function () { return this.role === role && this.onboardingComplete; };
const userSchema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  phoneNumber: { type: String, required: true, minlength: 11, maxlength: 11 },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ["client", "driver", "agent", "admin"], required: true },
  slug: { type: String, unique: true, lowercase: true },
  // auth state
  emailVerified: { type: Boolean, default: false },
  otpHash: { type: String, select: false }, otpExpires: Date,
  resetHash: { type: String, select: false }, resetExpires: Date,
  onboardingComplete: { type: Boolean, default: false },
  // common profile
  gender: { type: String, enum: ["male", "female"] },
   student: {
    cardNumber: { type: String, unique: true, sparse: true },
    cardId: String,
    fullName: String,
    institution: String,
    department: String,
    matricNumber: String,
    level: String,
    graduationYear: Number,
    photo: String,
    expiresAt: Date,
    phoneMatches: Boolean,
    verifiedAt: Date,
  },
  location: Object,
  profilePicture: String,
  // referral + loyalty
  referralCode: { type: String, unique: true },
  referredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  loyaltyPoints: { type: Number, default: 0 },
  // liveness
  livenessImage: String, livenessVerified: { type: Boolean, default: false },
  // client
  emergencyContact: { name: String, phone: String },
  homeAddress: String,
  // driver
  carDetails: { type: Object, required: need("driver") },
  driverLicense: { type: String, required: need("driver") },
  maritalStatus: { type: String, enum: ["single", "married", "divorced", "widowed"], required: need("driver") },
  YOE: { type: String, required: need("driver") },
  currentLocation: { type: String, required: need("driver") },
  languageSpoken: { type: String, required: need("driver") },
  gearType: { type: String, enum: ["manual", "automatic", "both"], required: need("driver") },
  vehicleType: { type: String, enum: ["car", "jeep", "mini-bus", "bus", "trailer", "any"], required: need("driver") },
  driverRoles: { type: [String], enum: ["ride-hauling", "airport", "chartered", "hired"], default: ["ride-hauling"] },
  interstate: { type: Boolean, default: false },
  isACHAN: { type: Boolean, default: false },
  achanDocument: { type: String, validate: { validator(v) { return !this.isACHAN || !!v; }, message: "ACHAN document is required when isACHAN is true" } },
  airportBase: { type: [String], default: [] },
  verified: { type: Boolean, default: false },
  ratings: { type: Number, default: 0 },
  // agent
  companyName: String, agentIdDocument: { type: String, required: need("agent") }, agentRegion: String,
  // soft delete
  isDeleted: { type: Boolean, default: false }, deletedAt: Date,
  forcedOffline: { type: Boolean, default: false },
offlineReason: String,
  rideTypeRequest: {
  types: [String], reason: String, vehiclePhoto: String, adminNote: String,
  status: { type: String, enum: ["none", "pending", "approved", "rejected"], default: "none" },
  approvedTypes: [String],
},
}, { timestamps: true });

userSchema.pre("validate", async function (next) {
  if (!this.referralCode) this.referralCode = "ED" + Math.random().toString(36).slice(2, 8).toUpperCase();
  if (this.isModified("email") || !this.slug) {
    const base = slugify(this.email, { lower: true, strict: true });
    let slug = base, n = 1;
    while (await mongoose.models.User.findOne({ slug, _id: { $ne: this._id } })) slug = `${base}-${n++}`;
    this.slug = slug;
  }
  next();
});
userSchema.set("toJSON", { transform: (_d, r) => { delete r.password; delete r.otpHash; delete r.resetHash; return r; } });
export default mongoose.model("User", userSchema);
