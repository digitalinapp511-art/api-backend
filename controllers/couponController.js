const mongoose = require("mongoose");
const Coupon = require("../models/Coupon");
const Plan = require("../models/Plan");

const evaluateCoupon = async (rawCode, baseAmount) => {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code) {
        return { valid: false, message: "Coupon code is required" };
    }
    const coupon = await Coupon.findOne({ code, isActive: true });
    if (!coupon) {
        return { valid: false, message: "अमान्य या निष्क्रिय कूपन कोड" };
    }
    if (coupon.expiresAt && coupon.expiresAt <= new Date()) {
        return { valid: false, message: "यह कूपन कोड समाप्त (expire) हो चुका है" };
    }
    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
        return { valid: false, message: "इस कूपन की उपयोग सीमा पूरी हो चुकी है" };
    }
    const amount = Number(baseAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
        return { valid: false, message: "Invalid plan amount" };
    }
    if (coupon.minAmount > 0 && amount < coupon.minAmount) {
        return {
            valid: false,
            message: `यह कूपन ₹${coupon.minAmount} या अधिक के प्लान पर लागू है`
        };
    }

    let discount =
        coupon.discountType === "flat"
            ? Number(coupon.discountValue)
            : (amount * Number(coupon.discountValue)) / 100;

    if (coupon.maxDiscount > 0 && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
    }

    // Keep payable amount at least ₹1 so PayU checkout remains valid
    discount = Math.min(discount, Math.max(0, amount - 1));
    discount = Number(discount.toFixed(2));
    const finalAmount = Number(Math.max(1, amount - discount).toFixed(2));

    return {
        valid: true,
        coupon,
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        originalAmount: Number(amount.toFixed(2)),
        discountAmount: discount,
        finalAmount,
        message: `कूपन ${coupon.code} लागू! ₹${discount} की बचत`
    };
};

// User endpoint: POST /api/subscription/validate-coupon
const validateCoupon = async (req, res) => {
    try {
        const { code, planId, amount } = req.body || {};
        let baseAmount = Number(amount);

        if (planId) {
            if (!mongoose.isValidObjectId(planId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid planId"
                });
            }
            const plan = await Plan.findOne({ _id: planId, isActive: true });
            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: "Plan not found"
                });
            }
            baseAmount = Number(plan.amount);
        }

        const result = await evaluateCoupon(code, baseAmount);
        if (!result.valid) {
            return res.status(400).json({
                success: false,
                valid: false,
                message: result.message
            });
        }

        return res.status(200).json({
            success: true,
            valid: true,
            code: result.code,
            discountType: result.discountType,
            discountValue: result.discountValue,
            originalAmount: result.originalAmount,
            discountAmount: result.discountAmount,
            finalAmount: result.finalAmount,
            message: result.message
        });
    } catch (error) {
        console.error("Validate Coupon Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to validate coupon"
        });
    }
};

// Admin CRUD
const listCoupons = async (req, res) => {
    try {
        const coupons = await Coupon.find().sort({ createdAt: -1 });
        return res.status(200).json({ success: true, coupons });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to load coupons" });
    }
};

const createCoupon = async (req, res) => {
    try {
        const {
            code,
            discountType,
            discountValue,
            maxDiscount,
            minAmount,
            usageLimit,
            expiresAt,
            description,
            isActive
        } = req.body || {};

        const cleanCode = String(code || "")
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9_-]/g, "");
        const value = Number(discountValue);

        if (!cleanCode) {
            return res.status(400).json({ success: false, message: "Coupon code is required" });
        }
        if (!Number.isFinite(value) || value < 1) {
            return res.status(400).json({ success: false, message: "Valid discount value is required" });
        }
        if (discountType === "percent" && value > 95) {
            return res.status(400).json({ success: false, message: "Percent discount cannot exceed 95%" });
        }

        const existing = await Coupon.findOne({ code: cleanCode });
        if (existing) {
            return res.status(409).json({ success: false, message: `Coupon "${cleanCode}" already exists` });
        }

        const coupon = await Coupon.create({
            code: cleanCode,
            discountType: discountType === "flat" ? "flat" : "percent",
            discountValue: value,
            maxDiscount: Math.max(0, Number(maxDiscount) || 0),
            minAmount: Math.max(0, Number(minAmount) || 0),
            usageLimit: Math.max(0, Number(usageLimit) || 0),
            expiresAt: expiresAt ? new Date(expiresAt) : null,
            description: String(description || "").trim(),
            isActive: isActive !== false
        });

        return res.status(201).json({
            success: true,
            message: `Coupon ${coupon.code} created`,
            coupon
        });
    } catch (error) {
        console.error("Create Coupon Error:", error);
        return res.status(500).json({ success: false, message: "Failed to create coupon" });
    }
};

const updateCoupon = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid coupon ID" });
        }
        const coupon = await Coupon.findById(id);
        if (!coupon) {
            return res.status(404).json({ success: false, message: "Coupon not found" });
        }
        const body = req.body || {};
        if (body.isActive !== undefined) coupon.isActive = Boolean(body.isActive);
        if (body.description !== undefined) coupon.description = String(body.description).trim();
        if (body.discountType === "flat" || body.discountType === "percent") {
            coupon.discountType = body.discountType;
        }
        if (body.discountValue !== undefined && Number(body.discountValue) >= 1) {
            coupon.discountValue = Number(body.discountValue);
        }
        if (body.maxDiscount !== undefined) coupon.maxDiscount = Math.max(0, Number(body.maxDiscount) || 0);
        if (body.minAmount !== undefined) coupon.minAmount = Math.max(0, Number(body.minAmount) || 0);
        if (body.usageLimit !== undefined) coupon.usageLimit = Math.max(0, Number(body.usageLimit) || 0);
        if (body.expiresAt !== undefined) {
            coupon.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
        }
        await coupon.save();
        return res.status(200).json({ success: true, message: "Coupon updated", coupon });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to update coupon" });
    }
};

const deleteCoupon = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid coupon ID" });
        }
        await Coupon.findByIdAndDelete(id);
        return res.status(200).json({ success: true, message: "Coupon deleted" });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to delete coupon" });
    }
};

module.exports = {
    evaluateCoupon,
    validateCoupon,
    listCoupons,
    createCoupon,
    updateCoupon,
    deleteCoupon
};
