
const mongoose = require("mongoose");
const OutputScan = require("../models/OutputScan");

// GET /admin/output/summary
const getOutputSummary = async (req, res) => {
  try {
    const [total, statuses, actions, averageTime] = await Promise.all([
      OutputScan.countDocuments(),

      OutputScan.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),

      OutputScan.aggregate([
        {
          $group: {
            _id: "$action",
            count: { $sum: 1 },
          },
        },
      ]),

      OutputScan.aggregate([
        { $match: { roundTripMs: { $ne: null } } },
        {
          $group: {
            _id: null,
            average: { $avg: "$roundTripMs" },
          },
        },
      ]),
    ]);

    res.json({
      totalScans: total,
      statuses: Object.fromEntries(
        statuses.map((item) => [item._id, item.count])
      ),
      actions: Object.fromEntries(
        actions.map((item) => [item._id, item.count])
      ),
      averageRoundTripMs: averageTime[0]?.average ?? null,
    });
  } catch (error) {
    console.error("getOutputSummary:", error.message);
    res.status(500).json({
      message: "Unable to fetch output scanner summary",
    });
  }
};

// GET /admin/output/timeseries
const getOutputTimeseries = async (req, res) => {
  try {
    const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));

    const since = new Date();
    since.setDate(since.getDate() - days);

    const data = await OutputScan.aggregate([
      {
        $match: {
          createdAt: { $gte: since },
        },
      },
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
            $sum: {
              $cond: [{ $eq: ["$action", "blocked"] }, 1, 0],
            },
          },
          redacted: {
            $sum: {
              $cond: [{ $eq: ["$status", "redacted"] }, 1, 0],
            },
          },
          failed: {
            $sum: {
              $cond: [{ $eq: ["$action", "failed"] }, 1, 0],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({ days, data });
  } catch (error) {
    console.error("getOutputTimeseries:", error.message);
    res.status(500).json({
      message: "Unable to fetch output scanner timeseries",
    });
  }
};

// GET /admin/output/categories
const getOutputCategories = async (req, res) => {
  try {
    const data = await OutputScan.aggregate([
      { $unwind: "$categories" },
      {
        $group: {
          _id: "$categories",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    res.json({
      categories: data.map((item) => ({
        category: item._id,
        count: item.count,
      })),
    });
  } catch (error) {
    console.error("getOutputCategories:", error.message);
    res.status(500).json({
      message: "Unable to fetch output scanner categories",
    });
  }
};

// GET /admin/output/scans
const getOutputScans = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const filter = {};

    if (["safe", "redacted", "blocked", "failed"].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    if (["released", "blocked", "failed"].includes(req.query.action)) {
      filter.action = req.query.action;
    }

    const [scans, total] = await Promise.all([
      OutputScan.find(filter)
        .select("-__v")
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      OutputScan.countDocuments(filter),
    ]);

    res.json({
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      scans,
    });
  } catch (error) {
    console.error("getOutputScans:", error.message);
    res.status(500).json({
      message: "Unable to fetch output scans",
    });
  }
};

// GET /admin/output/scans/:id
const getOutputScanById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid output scan ID",
      });
    }

    const scan = await OutputScan.findById(req.params.id)
      .select("-__v")
      .populate("user", "name email")
      .lean();

    if (!scan) {
      return res.status(404).json({
        message: "Output scan not found",
      });
    }

    res.json({ scan });
  } catch (error) {
    console.error("getOutputScanById:", error.message);
    res.status(500).json({
      message: "Unable to fetch output scan",
    });
  }
};

module.exports = {
  getOutputSummary,
  getOutputTimeseries,
  getOutputCategories,
  getOutputScans,
  getOutputScanById,
};
