
require("dotenv").config();
require("./config/guardConfig");

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const app = express();

app.use(cors({
  origin: "http://localhost:5173",
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());

const connectDB = require("./config/database");

const requireAuth = require("./middleware/auth");
const requireAdmin = require("./middleware/requireAdmin");

const authRouter = require("./routes/authRouter");
const chatRouter = require("./routes/chatRouter");
const adminRouter = require("./routes/adminRouter");

const cleanupExpiredScanText = require("./jobs/retentionCleanup");

app.use("/auth", authRouter);
app.use("/chat", requireAuth, chatRouter);
app.use("/admin", requireAuth, requireAdmin, adminRouter);

// Run text-retention cleanup
async function runRetentionCleanup() {
  try {
    const result = await cleanupExpiredScanText();

    console.log(
      `Retention cleanup completed. Scan texts cleared: ${result.scans}, Messages cleared: ${result.messages}`
    );
  } catch (error) {
    console.error("Retention cleanup failed:", error.message);
  }
}

connectDB()
  .then(() => {
    console.log("Database connection established successfully");

    // Run once at startup
    runRetentionCleanup();

    // Repeat every 24 hours
    setInterval(runRetentionCleanup, 24 * 60 * 60 * 1000);

    app.listen(process.env.PORT || 5000, () => {
      console.log("Server is running");
    });
  })
  .catch((err) => {
    console.log("Unable to connect to database: " + err.message);
  });
