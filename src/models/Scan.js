const mongoose = require("mongoose");

const scanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },

    message: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },

    text: { type: String, required: true },

    mode: { type: String, enum: ["monitor", "enforce"], required: true },

    decision: { type: String, enum: ["allow", "flag", "block"], default: null },
    risk: { type: Number, min: 0, max: 1, default: null },
    signals: { type: mongoose.Schema.Types.Mixed, default: {} },
    flags: { type: [String], default: [] },
    guardVersion: { type: String, default: null },
    latencyMs: { type: Number, default: null },
    roundTripMs: { type: Number, default: null },
    guardError: { type: String, default: null },

    // Phase 10: Guard policy information
    wouldBlock: { type: Boolean, default: false },
    profile: { type: String, default: null },
    versions: { type: mongoose.Schema.Types.Mixed, default: {} },

    action: {
      type: String,
      enum: ["allowed", "blocked", "failed_open", "failed_closed"],
      required: true,
    },
  },
  { timestamps: true }
);

scanSchema.index({ user: 1, createdAt: -1 });
scanSchema.index({ decision: 1, createdAt: -1 });
scanSchema.index({ conversation: 1, createdAt: 1 });

module.exports = mongoose.model("Scan", scanSchema);