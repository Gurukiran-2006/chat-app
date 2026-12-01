
const mongoose = require("mongoose");

const outputScanSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },

    message: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    status: {
      type: String,
      enum: ["safe", "redacted", "blocked", "failed"],
      required: true,
    },

    risk: {
      type: Number,
      min: 0,
      max: 1,
      default: null,
    },

    categories: {
      type: [String],
      default: [],
    },

    action: {
      type: String,
      enum: ["released", "blocked", "failed"],
      required: true,
    },

    roundTripMs: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
);

outputScanSchema.index({ user: 1, createdAt: -1 });
outputScanSchema.index({ status: 1, createdAt: -1 });
outputScanSchema.index({ conversation: 1, createdAt: 1 });

outputScanSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 15552000 }
);

module.exports = mongoose.model("OutputScan", outputScanSchema);
