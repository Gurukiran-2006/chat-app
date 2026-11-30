const express = require("express");
const router = express.Router();

const {
  getScans,
  getScanById,
  getSummary,
  getTimeseries,
  getCategories,
} = require("../controller/adminController");

router.get("/scans", getScans);
router.get("/scans/:id", getScanById);

router.get("/stats/summary", getSummary);
router.get("/stats/timeseries", getTimeseries);
router.get("/stats/categories", getCategories);

module.exports = router;