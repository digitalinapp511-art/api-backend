const express = require("express");
const router = express.Router();

const userAuthMiddleware = require("../middleware/userAuthMiddleware");
const {
    getMyReferral,
    applyReferralCode,
    getWeeklyLeaderboard
} = require("../controllers/referralController");

router.get("/leaderboard", getWeeklyLeaderboard);
router.get("/me", userAuthMiddleware, getMyReferral);
router.post("/apply", userAuthMiddleware, applyReferralCode);

module.exports = router;
