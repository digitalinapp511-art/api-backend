const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { aiAccessMiddleware } = require("../middleware/aiAccessMiddleware");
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

// Protected by AI Subscription / Daily Free Quota middleware
router.post("/rag-search", aiAccessMiddleware, ragSearch);
router.post("/kids-story", aiAccessMiddleware, kidsStory);
router.post("/puja-planner", aiAccessMiddleware, pujaPlanner);
router.post("/dream-interpreter", aiAccessMiddleware, dreamInterpreter);
router.post("/muhurat-advisor", aiAccessMiddleware, muhuratAdvisor);
router.post("/festival-card", aiAccessMiddleware, festivalCard);

// Admin AI Insights & Cache Control
router.get("/stats", authMiddleware, getAiStats);
router.delete("/cache", authMiddleware, clearAiCache);

module.exports = router;
