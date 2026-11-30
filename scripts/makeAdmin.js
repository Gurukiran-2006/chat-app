require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../src/config/database");
const User = require("../src/models/User");

async function makeAdmin() {
  try {
    await connectDB();

    const email = process.argv[2]?.trim().toLowerCase();

    if (!email) {
      console.log("Usage: node scripts/makeAdmin.js your-email");
      return;
    }

    const user = await User.findOneAndUpdate(
      { email },
      { $set: { role: "admin" } },
      { new: true }
    );

    if (!user) {
      console.log("User not found.");
      return;
    }

    console.log(`Admin role assigned to: ${user.email}`);
  } catch (error) {
    console.error("Failed to assign admin role:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

makeAdmin();