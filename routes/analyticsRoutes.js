const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { logEvent, getDashboard } = require("../controllers/analyticsController");

// Public / Devotee event tracking (lightweight, fire-and-forget)
router.post("/event", logEvent);

// Admin analytics dashboard
router.get("/dashboard", authMiddleware, getDashboard);

module.exports = router;
