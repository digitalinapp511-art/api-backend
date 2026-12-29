const mongoose = require("mongoose");

const payUTransactionSchema = new mongoose.Schema(
    {
        transactionId: {
            type: String,
            required: true,
            unique: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        amount: {
            type: Number,
            required: true,
            min: 0.01
        },

        productInfo: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        phone: {
            type: String,
            default: "",
            trim: true
        },

        planId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Plan",
            default: null
        },

        couponCode: {
            type: String,
            default: null,
            uppercase: true,
            trim: true
        },

        discountAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        environment: {
            type: String,
            enum: ["test", "production"],
            default: "test"
        },

        status: {
            type: String,
            enum: ["pending", "success", "failed"],
            default: "pending",
            index: true
        },

        payuPaymentId: {
            type: String,
            default: null
        },

        paymentMode: {
            type: String,
            default: null
        },

        rawStatus: {
            type: String,
            default: null
        },

        failureReason: {
            type: String,
            default: null
        },

        paidAt: {
            type: Date,
            default: null
        },

        lastCheckedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("PayUTransaction", payUTransactionSchema);
