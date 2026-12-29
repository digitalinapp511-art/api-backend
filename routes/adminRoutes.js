
const express = require("express");
const router = express.Router();

// Controllers
const {
    adminLogin
} = require("../controllers/adminController");

const {
    getAllUsers,
    getUserById,
    blockUser,
    unblockUser
} = require("../controllers/adminUserController");

const {
    getAdminAppConfig,
    updateAdminAppConfig
} = require("../controllers/appConfigController");

const {
    listPlans,
    createPlan,
    updatePlan,
    deletePlan,
    listSubscriptions,
    grantSubscription,
    cancelSubscription,
    listPayUTransactions,
    syncPayUTransactionById,
    syncAllPendingPayUTransactions
} = require("../controllers/adminSubscriptionController");

const {
    listCoupons,
    createCoupon,
    updateCoupon,
    deleteCoupon
} = require("../controllers/couponController");

// Admin Authentication Middleware
const authMiddleware = require("../middleware/authMiddleware");

// =====================================
// ADMIN LOGIN
// =====================================

router.post("/login", adminLogin);

// =====================================
// APP UPDATE & CONFIG
// =====================================

router.get("/app-config", authMiddleware, getAdminAppConfig);
router.put("/app-config", authMiddleware, updateAdminAppConfig);

// =====================================
// SUBSCRIPTIONS & PLANS
// =====================================

router.get("/plans", authMiddleware, listPlans);
router.post("/plans", authMiddleware, createPlan);
router.put("/plans/:id", authMiddleware, updatePlan);
router.delete("/plans/:id", authMiddleware, deletePlan);

router.get("/subscriptions", authMiddleware, listSubscriptions);
router.post("/subscriptions/grant", authMiddleware, grantSubscription);
router.put("/subscriptions/:id/cancel", authMiddleware, cancelSubscription);
router.get("/payu-transactions", authMiddleware, listPayUTransactions);
router.post("/payu-transactions/sync-pending", authMiddleware, syncAllPendingPayUTransactions);
router.post("/payu-transactions/:id/verify", authMiddleware, syncPayUTransactionById);

// Coupons
router.get("/coupons", authMiddleware, listCoupons);
router.post("/coupons", authMiddleware, createCoupon);
router.put("/coupons/:id", authMiddleware, updateCoupon);
router.delete("/coupons/:id", authMiddleware, deleteCoupon);

// =====================================
// USER MANAGEMENT
// =====================================

// Get All Users
router.get(
    "/users",
    authMiddleware,
    getAllUsers
);

// Get Single User
router.get(
    "/users/:id",
    authMiddleware,
    getUserById
);

// Block User
router.put(
    "/users/:id/block",
    authMiddleware,
    blockUser
);

// Unblock User
router.put(
    "/users/:id/unblock",
    authMiddleware,
    unblockUser
);

module.exports = router;
