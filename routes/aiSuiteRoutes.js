const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getAiConfig,
    updateAiConfig,
    submitAiReport,
    listAiReports,
    updateAiReport,
    pronunciationCoach,
    morningBriefing,
    studioGenerate,
    moodSearch,
    shlokaExplain
} = require("../controllers/aiSuiteController");

// Public / User AI Suite endpoints
router.get("/config", getAiConfig);
router.post("/report", submitAiReport);
router.post("/pronunciation-coach", pronunciationCoach);
router.post("/morning-briefing", morningBriefing);
router.post("/studio-generate", studioGenerate);
router.post("/mood-search", moodSearch);
router.post("/shloka-explain", shlokaExplain);

// Admin Moderation & Controls
router.put("/config", authMiddleware, updateAiConfig);
router.get("/reports", authMiddleware, listAiReports);
router.put("/reports/:id", authMiddleware, validateObjectId("id"), updateAiReport);

module.exports = router;
