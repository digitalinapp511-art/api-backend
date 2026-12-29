const express = require("express");
const router = express.Router();
const { aiChat } = require("../controllers/aiController");
const { aiAccessMiddleware } = require("../middleware/aiAccessMiddleware");

router.post("/chat", aiAccessMiddleware, aiChat);

module.exports = router;
