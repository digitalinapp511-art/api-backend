
const express = require("express");

const router = express.Router();

// Controllers
const {
    createOrder,
    verifyPayment
} = require("../controllers/paymentController");
const {
    getPayUConfigStatus,
    createPayUOrder,
    generatePayUHash,
    verifyPayUPayment,
    handlePayUCallback
} = require("../controllers/payuController");

// Middleware
const userAuthMiddleware = require("../middleware/userAuthMiddleware");


// =====================================
// PAYU ROUTES (TEST / LIVE VIA PAYU_ENV)
// =====================================

router.get("/payu/config", getPayUConfigStatus);

router.post(
    "/create",
    userAuthMiddleware,
    createPayUOrder
);

router.post(
    "/hash",
    userAuthMiddleware,
    generatePayUHash
);

router.post(
    "/payu/verify",
    userAuthMiddleware,
    verifyPayUPayment
);

router.post(
    "/payu/callback",
    express.urlencoded({ extended: true }),
    handlePayUCallback
);


// =====================================
// RAZORPAY ROUTES (UNCHANGED)
// =====================================

// Create Razorpay Order
router.post(
    "/create-order",
    userAuthMiddleware,
    createOrder
);


// Verify Payment (supports both Razorpay and legacy PayU verify call)
router.post(
    "/verify",
    userAuthMiddleware,
    (req, res, next) => {
        const body = req.body || {};
        if (!body.razorpay_order_id && (body.transactionId || body.txnid)) {
            return verifyPayUPayment(req, res, next);
        }
        return verifyPayment(req, res, next);
    }
);


module.exports = router;
