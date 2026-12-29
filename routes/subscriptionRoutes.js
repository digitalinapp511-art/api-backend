
const express = require("express");

const router = express.Router();

const {
    getMySubscription
} = require("../controllers/subscriptionController");
const {
    getAiQuotaStatus,
    claimReferralPass
} = require("../controllers/quotaController");
const { validateCoupon } = require("../controllers/couponController");

const userAuthMiddleware = require("../middleware/userAuthMiddleware");

// Get logged-in user's subscription
router.get(
    "/my-subscription",
    userAuthMiddleware,
    getMySubscription
);

// Daily free AI quota + referral reward status
router.get(
    "/quota",
    userAuthMiddleware,
    getAiQuotaStatus
);

// Validate promo / coupon code before checkout
router.post(
    "/validate-coupon",
    userAuthMiddleware,
    validateCoupon
);

// Claim free AI pass unlocked via referrals
router.post(
    "/claim-referral-pass",
    userAuthMiddleware,
    claimReferralPass
);

module.exports = router;
