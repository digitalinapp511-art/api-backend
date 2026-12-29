
const Subscription = require("../models/Subscription");

// =====================================
// GET MY SUBSCRIPTION
// =====================================

const getMySubscription = async (req, res) => {
    try {
        const userId = req.user._id;

        // Find latest subscription
        const subscription = await Subscription.findOne({
            userId
        })
            .populate("planId")
            .populate(
                "paymentId",
                "amount currency status razorpayPaymentId"
            )
            .populate(
                "payuTransactionId",
                "amount status payuPaymentId transactionId environment paymentMode"
            )
            .sort({ createdAt: -1 });

        // Check subscription exists
        if (!subscription) {
            return res.status(404).json({
                success: false,
                hasSubscription: false,
                message: "No subscription found"
            });
        }

        // Current date
        const currentDate = new Date();

        // Check expiry
        const isExpired =
            subscription.endDate <= currentDate;

        // Update expired status
        if (
            isExpired &&
            subscription.status === "active"
        ) {
            subscription.status = "expired";
            await subscription.save();
        }

        // Remaining days
        const remainingMilliseconds =
            subscription.endDate - currentDate;

        const remainingDays = Math.max(
            0,
            Math.ceil(
                remainingMilliseconds / (1000 * 60 * 60 * 24)
            )
        );

        // Active subscription check
        const isActive =
            subscription.status === "active" &&
            !isExpired;

        // Response
        return res.status(200).json({
            success: true,

            hasSubscription: true,

            subscription: {
                id: subscription._id,

                status: isActive
                    ? "active"
                    : subscription.status,

                isActive,

                plan: subscription.planId
                    ? {
                        id: subscription.planId._id,
                        name: subscription.planId.name,
                        code: subscription.planId.code,
                        amount: subscription.planId.amount,
                        durationDays:
                            subscription.planId.durationDays
                    }
                    : null,

                startDate: subscription.startDate,

                endDate: subscription.endDate,

                remainingDays,

                gateway: subscription.gateway || "razorpay",

                payment: subscription.payuTransactionId
                    ? {
                        amount: subscription.payuTransactionId.amount,
                        currency: "INR",
                        status: subscription.payuTransactionId.status,
                        paymentId:
                            subscription.payuTransactionId.payuPaymentId ||
                            subscription.payuTransactionId.transactionId,
                        environment: subscription.payuTransactionId.environment
                    }
                    : subscription.paymentId
                        ? {
                            amount: subscription.paymentId.amount,
                            currency: subscription.paymentId.currency,
                            status: subscription.paymentId.status,
                            paymentId:
                                subscription.paymentId.razorpayPaymentId
                        }
                        : null
            }
        });

    } catch (error) {
        console.error("Get Subscription Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch subscription details"
        });
    }
};


// =====================================
// EXPORT
// =====================================

module.exports = {
    getMySubscription
};
