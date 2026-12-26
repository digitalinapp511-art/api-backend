const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getNotifications,
    sendBroadcast,
    deleteNotification
} = require("../controllers/notificationController");

// Public history (for Flutter notification center & Admin)
router.get("/", getNotifications);

// Admin FCM broadcast & delete
router.post("/send", authMiddleware, sendBroadcast);
router.delete("/:id", authMiddleware, validateObjectId("id"), deleteNotification);

module.exports = router;
