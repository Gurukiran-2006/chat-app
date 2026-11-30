
const Scan = require("../models/Scan");
const Message = require("../models/Message");

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

async function cleanupExpiredScanText() {
  const cutoff = new Date(Date.now() - THIRTY_DAYS_MS);

  const scanResult = await Scan.updateMany(
    { createdAt: { $lt: cutoff }, text: { $ne: null } },
    { $set: { text: null } }
  );

  const messageResult = await Message.updateMany(
    { createdAt: { $lt: cutoff }, content: { $ne: "[Content expired]" } },
    { $set: { content: "[Content expired]" } }
  );

  return {
    scans: scanResult.modifiedCount,
    messages: messageResult.modifiedCount
  };
}

module.exports = cleanupExpiredScanText;
