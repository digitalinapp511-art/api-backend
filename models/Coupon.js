const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },
        discountType: {
            type: String,
            enum: ["percent", "flat"],
            default: "percent"
        },
        discountValue: {
            type: Number,
            required: true,
            min: 1
        },
        maxDiscount: {
            type: Number,
            default: 0,
            min: 0
        },
        minAmount: {
            type: Number,
            default: 0,
            min: 0
        },
        usageLimit: {
            type: Number,
            default: 0,
            min: 0
        },
        usedCount: {
            type: Number,
            default: 0,
            min: 0
        },
        expiresAt: {
            type: Date,
            default: null
        },
        description: {
            type: String,
            default: "",
            trim: true
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Coupon", couponSchema);
