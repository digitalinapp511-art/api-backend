const express = require("express");
const router = express.Router();

const userAuthMiddleware = require("../middleware/userAuthMiddleware");
const {
    getProgress,
    updatePreferences,
    syncJaap,
    getGlobalJaap,
    syncLekhan,
    toggleSankalpTask,
    getCertificate,
    toggleFavorite,
    saveDownload,
    removeDownload
} = require("../controllers/progressController");

// Public community counter
router.get("/jaap/global", getGlobalJaap);

// Authenticated user progress & sync APIs
router.get("/user/progress", userAuthMiddleware, getProgress);
router.put("/user/preferences", userAuthMiddleware, updatePreferences);
router.post("/user/jaap/sync", userAuthMiddleware, syncJaap);
router.post("/user/lekhan/sync", userAuthMiddleware, syncLekhan);
router.post("/user/sankalp/toggle", userAuthMiddleware, toggleSankalpTask);
router.get("/user/certificate", userAuthMiddleware, getCertificate);
router.post("/user/favorites/toggle", userAuthMiddleware, toggleFavorite);
router.post("/user/downloads", userAuthMiddleware, saveDownload);
router.delete("/user/downloads/:itemId", userAuthMiddleware, removeDownload);

module.exports = router;
