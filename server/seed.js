import "./config/index.js";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";
await mongoose.connect(process.env.MONGO_URI);
const email = process.env.ADMIN_EMAIL;
if (!(await User.findOne({ email }))) {
  await User.create({ firstName: "eDrive", lastName: "Admin", email, phoneNumber: "08000000000", role: "admin", emailVerified: true, onboardingComplete: true, password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) });
  console.log("Admin created:", email);
} else console.log("Admin already exists");
process.exit(0);
