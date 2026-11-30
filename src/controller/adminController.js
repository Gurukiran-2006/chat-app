
const mongoose = require("mongoose");
const Scan = require("../models/Scan");

// GET /admin/scans
const getScans = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const filter = {};

    if (["allow", "flag", "block"].includes(req.query.decision)) {
      filter.decision = req.query.decision;
    }

    if (["allowed", "blocked", "failed_open", "failed_closed"].includes(req.query.action)) {
      filter.action = req.query.action;
    }

    const [scans, total] = await Promise.all([
      Scan.find(filter)
        .select("-text")
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Scan.countDocuments(filter),
    ]);

    res.json({
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      scans,
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch scans" });
  }
};

// GET /admin/scans/:id
const getScanById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid scan ID" });
    }

    const scan = await Scan.findById(req.params.id)
      .select("-text")
      .populate("user", "name email")
      .lean();

    if (!scan) {
      return res.status(404).json({ message: "Scan not found" });
    }

    res.json({ scan });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch scan" });
  }
};

// GET /admin/stats/summary
const getSummary = async (req, res) => {
  try {
    const [total, decisions, actions, averageLatency] = await Promise.all([
      Scan.countDocuments(),
      Scan.aggregate([
        { $group: { _id: "$decision", count: { $sum: 1 } } },
      ]),
      Scan.aggregate([
        { $group: { _id: "$action", count: { $sum: 1 } } },
      ]),
      Scan.aggregate([
        { $match: { latencyMs: { $ne: null } } },
        { $group: { _id: null, average: { $avg: "$latencyMs" } } },
      ]),
    ]);

    res.json({
      totalScans: total,
      decisions: Object.fromEntries(
        decisions.map((item) => [item._id || "unknown", item.count])
      ),
      actions: Object.fromEntries(
        actions.map((item) => [item._id || "unknown", item.count])
      ),
      averageLatencyMs: averageLatency[0]?.average ?? null,
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch summary" });
  }
};

// GET /admin/stats/timeseries
const getTimeseries = async (req, res) => {
  try {
    const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
    const since = new Date();
    since.setDate(since.getDate() - days);

    const data = await Scan.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
              timezone: "UTC",
            },
          },
          total: { $sum: 1 },
          blocked: {
            $sum: { $cond: [{ $eq: ["$action", "blocked"] }, 1, 0] },
          },
          flagged: {
            $sum: { $cond: [{ $eq: ["$decision", "flag"] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({ days, data });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch timeseries" });
  }
};

// GET /admin/stats/categories
const getCategories = async (req, res) => {
  try {
    const data = await Scan.aggregate([
      { $unwind: "$flags" },
      { $group: { _id: "$flags", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.json({
      categories: data.map((item) => ({
        category: item._id,
        count: item.count,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch categories" });
  }
};

module.exports = {
  getScans,
  getScanById,
  getSummary,
  getTimeseries,
  getCategories,
};
