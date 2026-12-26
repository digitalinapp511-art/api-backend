const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getMandirConfig,
    updateMandirSettings,
    addDeity,
    updateDeity,
    deleteDeity,
    recordAction
} = require("../controllers/mandirController");

// Public APIs
router.get("/", getMandirConfig);
router.post("/action", recordAction);

// Admin APIs
router.put("/settings", authMiddleware, updateMandirSettings);
router.post("/deities", authMiddleware, addDeity);
router.put("/deities/:deityId", authMiddleware, validateObjectId("deityId"), updateDeity);
router.delete("/deities/:deityId", authMiddleware, validateObjectId("deityId"), deleteDeity);

module.exports = router;
