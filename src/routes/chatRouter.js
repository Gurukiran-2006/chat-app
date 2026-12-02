
const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");

const {
  getModels,
  createConversation,
  listConversation,
  getConversation,
  updateConversation,
  deleteConversation,
} = require("../controller/chatController");

const { sendMessage } = require("../controller/messageController");

const router = express.Router();

// Receive PDFs in memory; do not save uploaded files to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (req, file, cb) => {
    const isPdf =
      file.mimetype === "application/pdf" &&
      file.originalname.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      return cb(new Error("Only PDF files are allowed."));
    }

    cb(null, true);
  },
});

router.param("id", (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "invalid conversation id",
    });
  }

  next();
});

router.get("/models", getModels);
router.post("/conversations", createConversation);
router.get("/conversations", listConversation);
router.get("/conversations/:id", getConversation);
router.patch("/conversations/:id", updateConversation);
router.delete("/conversations/:id", deleteConversation);

// Accept an optional PDF with the user's message.
router.post(
  "/conversations/:id/messages",
  upload.single("pdf"),
  sendMessage
);

module.exports = router;
