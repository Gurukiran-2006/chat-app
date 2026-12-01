
const express = require("express");
const router = express.Router();

const {
  getScans,
  getScanById,
  getSummary,
  getTimeseries,
  getCategories,
} = require("../controller/adminController");

const {
  getOutputSummary,
  getOutputTimeseries,
  getOutputCategories,
  getOutputScans,
  getOutputScanById,
} = require("../controller/outputAdminController");

const {
  getRedTeamSummary,
  getRedTeamResults,
  getRedTeamFailures,
  getRedTeamCategories,
} = require("../controller/redTeamAdminController");


// Input Guard routes
router.get("/scans", getScans);
router.get("/scans/:id", getScanById);

router.get("/stats/summary", getSummary);
router.get("/stats/timeseries", getTimeseries);
router.get("/stats/categories", getCategories);

// Output Scanner routes
router.get("/output/summary", getOutputSummary);
router.get("/output/timeseries", getOutputTimeseries);
router.get("/output/categories", getOutputCategories);
router.get("/output/scans", getOutputScans);
router.get("/output/scans/:id", getOutputScanById);

// Red Team routes
router.get("/red-team/summary", getRedTeamSummary);
router.get("/red-team/results", getRedTeamResults);
router.get("/red-team/failures", getRedTeamFailures);
router.get("/red-team/categories", getRedTeamCategories);

module.exports = router;
