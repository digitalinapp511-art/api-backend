const mongoose = require("mongoose");
const Plan = require("../models/Plan");
const Subscription = require("../models/Subscription");
const PayUTransaction = require("../models/PayUTransaction");
const Payment = require("../models/Payment");
const User = require("../models/User");
const { getPayUConfig, verifyAndUpdatePayUTransaction } = require("./payuController");

// =====================================
// ADMIN PLANS CRUD
// =====================================

const listPlans = async (req, res) => {
    try {
        const plans = await Plan.find().sort({ amount: 1, createdAt: -1 });
        return res.status(200).json({
            success: true,
            plans
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to load plans"
        });
    }
};

const createPlan = async (req, res) => {
    try {
        const { name, code, amount, durationDays, description, features, isActive } =
            req.body || {};

        const cleanName = String(name || "").trim();
        const cleanCode = String(code || "").trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
        const numAmount = Number(amount);
        const numDays = Number(durationDays);

        if (!cleanName || !cleanCode) {
            return res.status(400).json({
                success: false,
                message: "Plan name and code are required"
            });
        }
        if (!Number.isFinite(numAmount) || numAmount < 1) {
            return res.status(400).json({
                success: false,
                message: "Valid plan amount (>= 1) is required"
            });
        }
        if (!Number.isInteger(numDays) || numDays < 1) {
            return res.status(400).json({
                success: false,
                message: "Valid durationDays (>= 1) is required"
            });
        }

        const existing = await Plan.findOne({ code: cleanCode });
        if (existing) {
            return res.status(409).json({
                success: false,
                message: `Plan code "${cleanCode}" already exists`
            });
        }

        const featureList = Array.isArray(features)
            ? features.map((f) => String(f || "").trim()).filter(Boolean)
            : String(features || "")
                  .split("\n")
                  .map((f) => f.trim())
                  .filter(Boolean);

        const plan = await Plan.create({
            name: cleanName,
            code: cleanCode,
            amount: numAmount,
            currency: "INR",
            durationDays: numDays,
            description: String(description || "").trim(),
            features: featureList,
            isActive: isActive !== false
        });

        return res.status(201).json({
            success: true,
            message: "Plan created successfully",
            plan
        });
    } catch (error) {
        console.error("Create Plan Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create plan"
        });
    }
};

const updatePlan = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid plan ID" });
        }

        const plan = await Plan.findById(id);
        if (!plan) {
            return res.status(404).json({ success: false, message: "Plan not found" });
        }

        const { name, amount, durationDays, description, features, isActive } =
            req.body || {};

        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (cleanName) plan.name = cleanName;
        }
        if (amount !== undefined) {
            const numAmount = Number(amount);
            if (!Number.isFinite(numAmount) || numAmount < 1) {
                return res.status(400).json({ success: false, message: "Invalid amount" });
            }
            plan.amount = numAmount;
        }
        if (durationDays !== undefined) {
            const numDays = Number(durationDays);
            if (!Number.isInteger(numDays) || numDays < 1) {
                return res.status(400).json({ success: false, message: "Invalid durationDays" });
            }
            plan.durationDays = numDays;
        }
        if (description !== undefined) {
            plan.description = String(description).trim();
        }
        if (features !== undefined) {
            plan.features = Array.isArray(features)
                ? features.map((f) => String(f || "").trim()).filter(Boolean)
                : String(features || "")
                      .split("\n")
                      .map((f) => f.trim())
                      .filter(Boolean);
        }
        if (isActive !== undefined) {
            plan.isActive = Boolean(isActive);
        }

        await plan.save();
        return res.status(200).json({
            success: true,
            message: "Plan updated successfully",
            plan
        });
    } catch (error) {
        console.error("Update Plan Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update plan"
        });
    }
};

const deletePlan = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid plan ID" });
        }

        const activeUse = await Subscription.countDocuments({ planId: id });
        if (activeUse > 0) {
            // Soft deactivate to keep subscription history intact
            await Plan.findByIdAndUpdate(id, { isActive: false });
            return res.status(200).json({
                success: true,
                message: "Plan has subscribers, so it was deactivated instead of deleted."
            });
        }

        await Plan.findByIdAndDelete(id);
        return res.status(200).json({
            success: true,
            message: "Plan deleted successfully"
        });
    } catch (error) {
        console.error("Delete Plan Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete plan"
        });
    }
};

// =====================================
// ADMIN SUBSCRIPTIONS & TRANSACTIONS
// =====================================

const listSubscriptions = async (req, res) => {
    try {
        const statusFilter = String(req.query.status || "all").trim().toLowerCase();
        const now = new Date();

        // Auto-expire past-due active subscriptions for accurate stats
        await Subscription.updateMany(
            { status: "active", endDate: { $lte: now } },
            { $set: { status: "expired" } }
        );

        const query = {};
        if (statusFilter === "active" || statusFilter === "expired" || statusFilter === "cancelled") {
            query.status = statusFilter;
        }

        const [subscriptions, activeCount, expiredCount, cancelledCount, payuStats, rzpStats] =
            await Promise.all([
                Subscription.find(query)
                    .populate("userId", "name email createdAt")
                    .populate("planId", "name code amount durationDays")
                    .populate("paymentId", "amount currency status razorpayPaymentId paidAt")
                    .populate(
                        "payuTransactionId",
                        "amount status payuPaymentId transactionId environment paymentMode phone couponCode discountAmount paidAt"
                    )
                    .sort({ createdAt: -1 })
                    .limit(200),
                Subscription.countDocuments({ status: "active" }),
                Subscription.countDocuments({ status: "expired" }),
                Subscription.countDocuments({ status: "cancelled" }),
                PayUTransaction.aggregate([
                    { $match: { status: "success" } },
                    { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
                ]),
                Payment.aggregate([
                    { $match: { status: "success" } },
                    { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
                ])
            ]);

        const payuRevenue = payuStats[0]?.total || 0;
        const rzpRevenue = rzpStats[0]?.total || 0;

        return res.status(200).json({
            success: true,
            stats: {
                activeSubscriptions: activeCount,
                expiredSubscriptions: expiredCount,
                cancelledSubscriptions: cancelledCount,
                totalRevenue: Number((payuRevenue + rzpRevenue).toFixed(2)),
                payuRevenue: Number(payuRevenue.toFixed(2)),
                razorpayRevenue: Number(rzpRevenue.toFixed(2)),
                payuSuccessCount: payuStats[0]?.count || 0
            },
            subscriptions
        });
    } catch (error) {
        console.error("List Subscriptions Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load subscriptions"
        });
    }
};

const grantSubscription = async (req, res) => {
    try {
        const { email, planId, durationDays } = req.body || {};
        const cleanEmail = String(email || "").trim().toLowerCase();

        if (!cleanEmail) {
            return res.status(400).json({ success: false, message: "User email is required" });
        }

        const user = await User.findOne({ email: cleanEmail });
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found with that email" });
        }

        if (!planId || !mongoose.isValidObjectId(planId)) {
            return res.status(400).json({ success: false, message: "Valid planId is required" });
        }

        const plan = await Plan.findById(planId);
        if (!plan) {
            return res.status(404).json({ success: false, message: "Plan not found" });
        }

        const days = Number.isInteger(Number(durationDays)) && Number(durationDays) > 0
            ? Number(durationDays)
            : plan.durationDays;

        // Close any previous active subscription
        await Subscription.updateMany(
            { userId: user._id, status: "active" },
            { $set: { status: "expired" } }
        );

        const startDate = new Date();
        const endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + days);

        const subscription = await Subscription.create({
            userId: user._id,
            planId: plan._id,
            gateway: "manual",
            startDate,
            endDate,
            status: "active"
        });

        return res.status(201).json({
            success: true,
            message: `Granted ${plan.name} (${days} days) to ${user.email}`,
            subscription
        });
    } catch (error) {
        console.error("Grant Subscription Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to grant subscription"
        });
    }
};

const cancelSubscription = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid subscription ID" });
        }

        const sub = await Subscription.findById(id);
        if (!sub) {
            return res.status(404).json({ success: false, message: "Subscription not found" });
        }

        sub.status = "cancelled";
        sub.cancelledAt = new Date();
        await sub.save();

        return res.status(200).json({
            success: true,
            message: "Subscription cancelled",
            subscription: sub
        });
    } catch (error) {
        console.error("Cancel Subscription Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to cancel subscription"
        });
    }
};

const listPayUTransactions = async (req, res) => {
    try {
        const transactions = await PayUTransaction.find()
            .populate("userId", "name email")
            .populate("planId", "name code")
            .sort({ createdAt: -1 })
            .limit(200);

        return res.status(200).json({
            success: true,
            transactions
        });
    } catch (error) {
        console.error("List PayU Transactions Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load PayU transactions"
        });
    }
};

const syncPayUTransactionById = async (req, res) => {
    try {
        const config = getPayUConfig(req);
        if (!config.configured) {
            return res.status(503).json({
                success: false,
                message: "PayU credentials not configured on server"
            });
        }
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid transaction ID" });
        }
        const txn = await PayUTransaction.findById(id);
        if (!txn) {
            return res.status(404).json({ success: false, message: "Transaction not found" });
        }
        const result = await verifyAndUpdatePayUTransaction(txn, config);
        return res.status(200).json({
            success: true,
            status: result.status,
            verified: Boolean(result.verified),
            message:
                result.status === "SUCCESS"
                    ? "Verified as SUCCESS & subscription activated!"
                    : result.message || `Status: ${result.status}`,
            transaction: result.txn || txn
        });
    } catch (error) {
        console.error("Admin Sync PayU Txn Error:", error);
        return res.status(500).json({ success: false, message: "Failed to verify with PayU" });
    }
};

const syncAllPendingPayUTransactions = async (req, res) => {
    try {
        const config = getPayUConfig(req);
        if (!config.configured) {
            return res.status(503).json({
                success: false,
                message: "PayU credentials not configured on server"
            });
        }
        const pending = await PayUTransaction.find({ status: "pending" })
            .sort({ createdAt: -1 })
            .limit(30);

        let successCount = 0;
        let failedCount = 0;
        let pendingCount = 0;

        for (const txn of pending) {
            const result = await verifyAndUpdatePayUTransaction(txn, config);
            if (result.status === "SUCCESS") successCount += 1;
            else if (result.status === "FAILED") failedCount += 1;
            else pendingCount += 1;
        }

        return res.status(200).json({
            success: true,
            checked: pending.length,
            successCount,
            failedCount,
            pendingCount,
            message: `Checked ${pending.length}: ${successCount} SUCCESS, ${failedCount} FAILED, ${pendingCount} still pending`
        });
    } catch (error) {
        console.error("Admin Sync All Pending Error:", error);
        return res.status(500).json({ success: false, message: "Failed to sync pending payments" });
    }
};

module.exports = {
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
};
