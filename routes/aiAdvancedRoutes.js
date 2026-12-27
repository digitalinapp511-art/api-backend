const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
    ragSearch,
    kidsStory,
    pujaPlanner,
    dreamInterpreter,
    muhuratAdvisor,
    festivalCard,
    getAiStats,
    clearAiCache
} = require("../controllers/aiAdvancedController");

// Public / Devotee AI Advanced Endpoints (All Free — No Paywall)
router.post("/rag-search", ragSearch);
router.post("/kids-story", kidsStory);
router.post("/puja-planner", pujaPlanner);
router.post("/dream-interpreter", dreamInterpreter);
router.post("/muhurat-advisor", muhuratAdvisor);
router.post("/festival-card", festivalCard);

// Admin AI Insights & Cache Control
router.get("/stats", authMiddleware, getAiStats);
router.delete("/cache", authMiddleware, clearAiCache);

module.exports = router;
