const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const {
    getMetaStatus,
    trackMetaEvent,
    sendMetaTestEvent
} = require("../controllers/metaController");

router.get("/status", getMetaStatus);
router.post("/event", trackMetaEvent);
router.post("/test", authMiddleware, sendMetaTestEvent);

module.exports = router;
