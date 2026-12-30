const crypto = require("crypto");
const mongoose = require("mongoose");
const PayUTransaction = require("../models/PayUTransaction");
const Plan = require("../models/Plan");
const Subscription = require("../models/Subscription");
const Coupon = require("../models/Coupon");
const { evaluateCoupon } = require("./couponController");
const { sendMetaEvent } = require("../utils/metaCapi");

// Idempotently activates or returns a Subscription for a verified PayU transaction
const activateSubscriptionForPayU = async (txn) => {
    if (!txn || !txn.planId) return null;
    try {
        const existing = await Subscription.findOne({ payuTransactionId: txn._id });
        if (existing) return existing;

        const plan = await Plan.findById(txn.planId);
        if (!plan) return null;

        await Subscription.updateMany(
            { userId: txn.userId, status: "active" },
            { $set: { status: "expired" } }
        );

        const startDate = new Date();
        const endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + (plan.durationDays || 30));

        const subscription = await Subscription.create({
            userId: txn.userId,
            planId: plan._id,
            payuTransactionId: txn._id,
            gateway: "payu",
            startDate,
            endDate,
            status: "active"
        });
        if (txn.couponCode) {
            await Coupon.updateOne(
                { code: txn.couponCode },
                { $inc: { usedCount: 1 } }
            );
        }
        // Server-side Meta CAPI: Purchase (deduplicated with client via event_id = payu_<txnid>)
        if (txn.environment === "production") {
            sendMetaEvent({
                eventName: "Purchase",
                eventId: `payu_${txn.transactionId}`,
                user: {
                    userId: txn.userId,
                    name: txn.name,
                    email: txn.email,
                    phone: txn.phone
                },
                customData: {
                    currency: "INR",
                    value: Number(txn.amount),
                    content_name: txn.productInfo || plan.name,
                    content_ids: [String(plan._id)],
                    content_type: "product",
                    order_id: txn.transactionId
                }
            });
        }
        return subscription;
    } catch (error) {
        if (error && error.code === 11000) {
            const found = await Subscription.findOne({ payuTransactionId: txn._id });
            if (found) return found;
            // Handle legacy non-partial unique index paymentId_1 if present in existing DB
            if (error.keyPattern && error.keyPattern.paymentId) {
                try {
                    const indexes = await Subscription.collection.indexes();
                    const legacyIdx = indexes.find(
                        (i) => i.name === "paymentId_1" && i.unique && !i.partialFilterExpression
                    );
                    if (legacyIdx) {
                        await Subscription.collection.dropIndex("paymentId_1");
                        await Subscription.syncIndexes();
                        const plan = await Plan.findById(txn.planId);
                        if (plan) {
                            const startDate = new Date();
                            const endDate = new Date(startDate);
                            endDate.setDate(endDate.getDate() + (plan.durationDays || 30));
                            return await Subscription.create({
                                userId: txn.userId,
                                planId: plan._id,
                                payuTransactionId: txn._id,
                                gateway: "payu",
                                startDate,
                                endDate,
                                status: "active"
                            });
                        }
                    }
                } catch (idxErr) {
                    console.error("Legacy paymentId_1 index cleanup failed:", idxErr);
                }
            }
            console.error("Duplicate key prevented PayU Subscription creation:", error.message);
            return null;
        }
        console.error("Activate PayU Subscription Error:", error);
        return null;
    }
};

// =====================================
// PAYU HELPERS & CONFIG
// =====================================

const ALLOWED_SDK_HASH_NAMES = new Set([
    // Core payment hashes
    "payment_hash",
    "payment",
    "payment_source",
    // PayU Checkout Pro 3.x dynamic hashNames (with and without _hash suffix)
    "vas_for_mobile_sdk",
    "vas_for_mobile_sdk_hash",
    "payment_related_details_for_mobile_sdk",
    "payment_related_details_for_mobile_sdk_hash",
    "get_checkout_details",
    "get_checkout_details_hash",
    "get_sdk_configuration",
    "get_sdk_configuration_hash",
    "get_all_offer_details",
    "get_all_offer_details_hash",
    "fetch_offer_details",
    "check_offer_status",
    "check_offer_status_hash",
    "quickPayEvent",
    "quick_pay_event",
    "quick_pay_event_hash",
    "get_eligible_payment_options",
    "validateVPA",
    "validate_vpa",
    "getBinInfo",
    "bin_info",
    "bin_info_hash",
    "check_isDomestic",
    "check_is_domestic",
    "check_is_domestic_hash",
    "eligibleBinsForEMI",
    "eligible_bins_for_emi",
    "eligible_bins_for_emi_hash",
    "getEmiAmountAccordingToInterest",
    "get_emi_amount_according_to_interest",
    "delete_user_card",
    "delete_user_card_hash",
    "edit_user_card",
    "edit_user_card_hash",
    "get_user_cards",
    "get_user_cards_hash",
    "save_user_card",
    "save_user_card_hash",
    "get_stored_card",
    "mcpLookup",
    "mcp_lkp",
    "mcp_lkp_hash",
    "standing_instruction",
    "standing_instruction_hash",
    "verify_payment",
    "verify_payment_hash",
    "check_balance",
    "fetch_wallet_balance",
    "fetch_wallet_balance_hash",
    "get_merchant_ibibo_codes",
    "get_merchant_ibibo_codes_hash",
    "get_transaction_info",
    "check_action_status",
    "mobile_sdk_hash",
    "get_downtime_details",
    "get_global_vault_details",
    "get_netbanking_default_bank"
]);

const getBaseUrlFromRequest = (req) => {
    const configuredBase = (process.env.PAYU_CALLBACK_BASE_URL || "").trim().replace(/\/+$/, "");
    if (configuredBase) return configuredBase;
    const forwardedProto = (req.get("x-forwarded-proto") || "").split(",")[0].trim();
    const proto = forwardedProto || req.protocol || "https";
    return `${proto}://${req.get("host")}`;
};

const getPayUConfig = (req) => {
    const key = (process.env.PAYU_MERCHANT_KEY || "").trim();
    const salt = (process.env.PAYU_MERCHANT_SALT || "").trim();
    const rawEnv = (process.env.PAYU_ENV || "test").trim().toLowerCase();
    const isProduction = rawEnv === "production" || rawEnv === "prod" || rawEnv === "live";
    const env = isProduction ? "production" : "test";

    const baseUrl = req ? getBaseUrlFromRequest(req) : "";
    const defaultCallback = baseUrl ? `${baseUrl}/api/payment/payu/callback` : "";

    const surl = (process.env.PAYU_SURL || defaultCallback).trim();
    const furl = (process.env.PAYU_FURL || defaultCallback).trim();

    const verifyUrl = isProduction
        ? "https://info.payu.in/merchant/postservice.php?form=2"
        : "https://test.payu.in/merchant/postservice.php?form=2";

    return {
        key,
        salt,
        env,
        sdkEnvironment: isProduction ? "0" : "1",
        isProduction,
        isTestMode: !isProduction,
        configured: Boolean(key && salt),
        surl,
        furl,
        verifyUrl
    };
};

const sha512Hex = (input) =>
    crypto.createHash("sha512").update(input, "utf8").digest("hex");

const hmacSha256Base64 = (input, key) =>
    crypto.createHmac("sha256", key).update(input, "utf8").digest("base64");

const hmacSha256Hex = (input, key) =>
    crypto.createHmac("sha256", key).update(input, "utf8").digest("hex");

const safeHexEqual = (a, b) => {
    if (typeof a !== "string" || typeof b !== "string") return false;
    if (!/^[a-f0-9]+$/i.test(a) || !/^[a-f0-9]+$/i.test(b)) return false;
    const bufA = Buffer.from(a.toLowerCase(), "hex");
    const bufB = Buffer.from(b.toLowerCase(), "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
};

const sanitizePhone = (raw) => {
    const digits = String(raw || "").replace(/\D/g, "");
    if (digits.length === 10) return digits;
    if (digits.length > 10) return digits.slice(-10);
    return "";
};

const formatAmount = (amount) => Number(amount).toFixed(2);

const generateTxnId = () => {
    const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
    return `DBH${Date.now()}${rand}`;
};

const escapeHtml = (value) =>
    String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const sendMissingConfig = (res, config) =>
    res.status(503).json({
        success: false,
        configured: false,
        env: config.env,
        message:
            "PayU credentials not configured yet. Please add PAYU_MERCHANT_KEY, PAYU_MERCHANT_SALT, and PAYU_ENV=test in server .env / Hostinger Environment Variables."
    });

// =====================================
// GET PAYU CONFIG (PUBLIC SAFE FIELDS)
// =====================================

const getPayUConfigStatus = (req, res) => {
    const config = getPayUConfig(req);
    return res.status(200).json({
        success: true,
        configured: config.configured,
        env: config.env,
        sdkEnvironment: config.sdkEnvironment,
        isTestMode: config.isTestMode,
        key: config.configured ? config.key : null,
        surl: config.surl,
        furl: config.furl
    });
};

// =====================================
// CREATE PAYU TRANSACTION
// =====================================

const createPayUOrder = async (req, res) => {
    try {
        const config = getPayUConfig(req);
        if (!config.configured) {
            return sendMissingConfig(res, config);
        }

        const userId = req.user._id;
        const { planId, productInfo, email, name, phone, couponCode } = req.body || {};
        let amount = Number(req.body?.amount);
        let finalProductInfo = String(productInfo || "Divine Bhakti Payment").trim().slice(0, 100);
        let linkedPlanId = null;
        let appliedCouponCode = null;
        let discountAmount = 0;

        // If planId is passed, always use trusted DB plan amount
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
                    message: "Plan not found or inactive"
                });
            }
            amount = Number(plan.amount);
            finalProductInfo = String(plan.name || finalProductInfo).trim().slice(0, 100);
            linkedPlanId = plan._id;
        }

        if (!Number.isFinite(amount) || amount < 1 || amount > 500000) {
            return res.status(400).json({
                success: false,
                message: "Amount must be between ₹1 and ₹5,00,000"
            });
        }

        // Apply server-verified coupon discount if provided
        if (couponCode && String(couponCode).trim()) {
            const evalRes = await evaluateCoupon(couponCode, amount);
            if (!evalRes.valid) {
                return res.status(400).json({
                    success: false,
                    message: evalRes.message
                });
            }
            amount = evalRes.finalAmount;
            appliedCouponCode = evalRes.code;
            discountAmount = evalRes.discountAmount;
        }

        const finalAmount = Number(amount.toFixed(2));
        const finalEmail = String(email || req.user.email || "devotee@divinebhakti.app")
            .trim()
            .toLowerCase();
        const finalName = String(name || req.user.name || "Devotee")
            .trim()
            .slice(0, 60);
        const finalPhone = sanitizePhone(phone || req.user.phone);

        if (!finalEmail || !finalEmail.includes("@")) {
            return res.status(400).json({
                success: false,
                message: "Valid email is required"
            });
        }

        if (!finalName) {
            return res.status(400).json({
                success: false,
                message: "Name is required"
            });
        }

        const transactionId = generateTxnId();

        const txn = await PayUTransaction.create({
            transactionId,
            userId,
            amount: finalAmount,
            productInfo: finalProductInfo,
            email: finalEmail,
            name: finalName,
            phone: finalPhone,
            planId: linkedPlanId,
            couponCode: appliedCouponCode,
            discountAmount,
            environment: config.env,
            status: "pending"
        });

        // Server-side Meta CAPI: InitiateCheckout (non-blocking)
        sendMetaEvent({
            eventName: "InitiateCheckout",
            eventId: `ic_${txn.transactionId}`,
            req,
            user: {
                userId,
                name: finalName,
                email: finalEmail,
                phone: finalPhone
            },
            customData: {
                currency: "INR",
                value: finalAmount,
                content_name: finalProductInfo,
                content_ids: linkedPlanId ? [String(linkedPlanId)] : [txn.transactionId],
                content_type: "product",
                num_items: 1
            }
        });

        return res.status(201).json({
            success: true,
            message: `PayU order created (${config.env.toUpperCase()} mode)`,
            transactionId: txn.transactionId,
            txnId: txn.transactionId,
            amount: formatAmount(txn.amount),
            numericAmount: txn.amount,
            couponCode: appliedCouponCode,
            discountAmount,
            productInfo: txn.productInfo,
            email: txn.email,
            name: txn.name,
            phone: txn.phone,
            status: "PENDING",
            payuKey: config.key,
            env: config.env,
            sdkEnvironment: config.sdkEnvironment,
            isTestMode: config.isTestMode,
            surl: config.surl,
            furl: config.furl
        });
    } catch (error) {
        console.error("Create PayU Order Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to create PayU payment order"
        });
    }
};

// =====================================
// GENERATE PAYU HASH (SERVER-SIDE ONLY)
// =====================================

const generatePayUHash = async (req, res) => {
    try {
        const config = getPayUConfig(req);
        if (!config.configured) {
            return sendMissingConfig(res, config);
        }

        const userId = req.user._id;
        const {
            hashName: rawHashName,
            hashString: rawHashString,
            hashType: rawHashType,
            postSalt: rawPostSalt,
            txnid: rawTxnId
        } = req.body || {};

        // 1) PayU Checkout Pro SDK callback format: { hashName, hashString, hashType, postSalt }
        if (rawHashName && typeof rawHashString === "string") {
            const hashName = String(rawHashName).trim();
            const hashString = rawHashString;
            const hashType = String(rawHashType || "V1").trim().toUpperCase();
            const postSalt = rawPostSalt ? String(rawPostSalt) : "";

            if (!ALLOWED_SDK_HASH_NAMES.has(hashName)) {
                console.warn("PayU unknown hashName requested:", hashName);
                return res.status(400).json({
                    success: false,
                    message: `Unsupported hashName: ${hashName}`
                });
            }

            const isPaymentHash = hashName === "payment_hash" || hashName === "payment";
            if (isPaymentHash && !hashString.startsWith(`${config.key}|`)) {
                return res.status(400).json({
                    success: false,
                    message: "Hash string merchant key mismatch"
                });
            }

            // Extra integrity check for actual payment hash
            if (isPaymentHash) {
                const parts = hashString.split("|");
                const txnidFromHash = (parts[1] || rawTxnId || "").trim();
                const amountFromHash = Number(parts[2]);

                if (!txnidFromHash) {
                    return res.status(400).json({
                        success: false,
                        message: "Missing txnid in payment_hash"
                    });
                }

                const txn = await PayUTransaction.findOne({
                    transactionId: txnidFromHash,
                    userId
                });

                if (!txn) {
                    return res.status(404).json({
                        success: false,
                        message: "PayU transaction not found for this user"
                    });
                }

                if (
                    !Number.isFinite(amountFromHash) ||
                    Math.abs(amountFromHash - txn.amount) > 0.01
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Payment amount mismatch"
                    });
                }
            }

            let calculatedHash;
            if (hashType === "V2") {
                // PayU V2 hashes use HMAC-SHA256 with merchant salt
                // mcp_lkp / certain APIs expect base64 or hex; Checkout Pro v2 uses hex for SHA-256 HMAC
                calculatedHash = hashName === "mcp_lkp_hash"
                    ? hmacSha256Base64(hashString, config.salt)
                    : hmacSha256Hex(hashString, config.salt);
            } else {
                const payload = postSalt
                    ? `${hashString}${config.salt}${postSalt}`
                    : `${hashString}${config.salt}`;
                calculatedHash = sha512Hex(payload);
            }

            return res.status(200).json({
                success: true,
                hashName,
                hashType,
                hash: calculatedHash,
                [hashName]: calculatedHash
            });
        }

        // 2) Legacy simple format: { txnid }
        const txnid = String(rawTxnId || "").trim();
        if (!txnid) {
            return res.status(400).json({
                success: false,
                message: "hashName & hashString (or txnid) are required"
            });
        }

        const txn = await PayUTransaction.findOne({
            transactionId: txnid,
            userId
        });

        if (!txn) {
            return res.status(404).json({
                success: false,
                message: "PayU transaction not found"
            });
        }

        const amt = formatAmount(txn.amount);
        // Official PayU V1 request hash:
        // key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT
        const hashInput = `${config.key}|${txn.transactionId}|${amt}|${txn.productInfo}|${txn.name}|${txn.email}|||||||||||${config.salt}`;
        const calculatedHash = sha512Hex(hashInput);

        return res.status(200).json({
            success: true,
            hashName: "payment_hash",
            hashType: "V1",
            hash: calculatedHash,
            payment_hash: calculatedHash
        });
    } catch (error) {
        console.error("Generate PayU Hash Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to generate payment hash"
        });
    }
};

// =====================================
// VERIFY PAYU PAYMENT (SERVER-TO-SERVER)
// =====================================

const verifyPayUPayment = async (req, res) => {
    try {
        const config = getPayUConfig(req);
        if (!config.configured) {
            return sendMissingConfig(res, config);
        }

        const userId = req.user._id;
        const transactionId = String(
            req.body?.transactionId || req.body?.txnid || ""
        ).trim();

        if (!transactionId) {
            return res.status(400).json({
                success: false,
                message: "transactionId is required"
            });
        }

        const txn = await PayUTransaction.findOne({
            transactionId,
            userId
        });

        if (!txn) {
            return res.status(404).json({
                success: false,
                message: "PayU transaction not found"
            });
        }

        if (txn.status === "success") {
            const subscription = await activateSubscriptionForPayU(txn);
            return res.status(200).json({
                success: true,
                verified: true,
                status: "SUCCESS",
                transactionId: txn.transactionId,
                payuPaymentId: txn.payuPaymentId,
                paymentMode: txn.paymentMode,
                amount: txn.amount,
                environment: txn.environment,
                subscription: subscription
                    ? {
                        id: subscription._id,
                        status: subscription.status,
                        startDate: subscription.startDate,
                        endDate: subscription.endDate
                    }
                    : null,
                message: "Payment already verified"
            });
        }

        // Official PayU verify_payment API hash:
        // sha512(key|command|var1|salt)
        const command = "verify_payment";
        const verifyHash = sha512Hex(`${config.key}|${command}|${txn.transactionId}|${config.salt}`);

        const formBody = new URLSearchParams({
            key: config.key,
            command,
            var1: txn.transactionId,
            hash: verifyHash
        });

        const payuResponse = await fetch(config.verifyUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                Accept: "application/json"
            },
            body: formBody.toString()
        });

        const rawText = await payuResponse.text();
        let data = {};
        try {
            data = JSON.parse(rawText);
        } catch (_) {
            console.error("PayU verify non-JSON response:", rawText.slice(0, 300));
            return res.status(502).json({
                success: false,
                verified: false,
                status: "PENDING",
                message: "Invalid response from PayU verification server"
            });
        }

        const detail = data?.transaction_details?.[txn.transactionId];
        txn.lastCheckedAt = new Date();

        if (!detail) {
            await txn.save();
            return res.status(200).json({
                success: false,
                verified: false,
                status: "PENDING",
                transactionId: txn.transactionId,
                message: data?.msg || "Transaction not yet settled on PayU"
            });
        }

        const payuStatus = String(detail.status || "").trim().toLowerCase();
        const payuAmount = Number(detail.amt ?? detail.transaction_amount ?? 0);
        txn.rawStatus = payuStatus;
        txn.payuPaymentId = detail.mihpayid ? String(detail.mihpayid) : txn.payuPaymentId;
        txn.paymentMode = detail.mode ? String(detail.mode) : txn.paymentMode;

        const amountMatches =
            Number.isFinite(payuAmount) && Math.abs(payuAmount - txn.amount) <= 0.01;

        if (payuStatus === "success" && amountMatches) {
            txn.status = "success";
            txn.paidAt = txn.paidAt || new Date();
            txn.failureReason = null;
            await txn.save();

            const subscription = await activateSubscriptionForPayU(txn);

            return res.status(200).json({
                success: true,
                verified: true,
                status: "SUCCESS",
                transactionId: txn.transactionId,
                payuPaymentId: txn.payuPaymentId,
                paymentMode: txn.paymentMode,
                amount: txn.amount,
                environment: txn.environment,
                subscription: subscription
                    ? {
                        id: subscription._id,
                        status: subscription.status,
                        startDate: subscription.startDate,
                        endDate: subscription.endDate
                    }
                    : null,
                message: subscription
                    ? "PayU payment verified & subscription activated!"
                    : "PayU payment verified successfully"
            });
        }

        if (payuStatus === "failure" || payuStatus === "failed") {
            txn.status = "failed";
            txn.failureReason = String(
                detail.error_Message || detail.field9 || "Payment failed"
            ).slice(0, 200);
            await txn.save();

            return res.status(200).json({
                success: false,
                verified: false,
                status: "FAILED",
                transactionId: txn.transactionId,
                payuPaymentId: txn.payuPaymentId,
                amount: txn.amount,
                environment: txn.environment,
                message: txn.failureReason
            });
        }

        await txn.save();
        return res.status(200).json({
            success: false,
            verified: false,
            status: "PENDING",
            transactionId: txn.transactionId,
            payuPaymentId: txn.payuPaymentId,
            amount: txn.amount,
            environment: txn.environment,
            message: `PayU transaction status: ${payuStatus || "pending"}`
        });
    } catch (error) {
        console.error("Verify PayU Payment Error:", error);
        return res.status(500).json({
            success: false,
            verified: false,
            message: "Unable to verify PayU payment"
        });
    }
};

// Shared server-to-server PayU verify_payment helper
const verifyAndUpdatePayUTransaction = async (txn, config) => {
    const command = "verify_payment";
    const verifyHash = sha512Hex(`${config.key}|${command}|${txn.transactionId}|${config.salt}`);
    const formBody = new URLSearchParams({
        key: config.key,
        command,
        var1: txn.transactionId,
        hash: verifyHash
    });

    const payuResponse = await fetch(config.verifyUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json"
        },
        body: formBody.toString()
    });

    const rawText = await payuResponse.text();
    let data = {};
    try {
        data = JSON.parse(rawText);
    } catch (_) {
        console.error("PayU verify non-JSON response:", rawText.slice(0, 300));
        return { error: "Invalid response from PayU verification server", status: "PENDING" };
    }

    const detail = data?.transaction_details?.[txn.transactionId];
    txn.lastCheckedAt = new Date();

    if (!detail) {
        await txn.save();
        return {
            verified: false,
            status: "PENDING",
            message: data?.msg || "Transaction not yet settled on PayU",
            txn
        };
    }

    const payuStatus = String(detail.status || "").trim().toLowerCase();
    const payuAmount = Number(detail.amt ?? detail.transaction_amount ?? 0);
    txn.rawStatus = payuStatus;
    txn.payuPaymentId = detail.mihpayid ? String(detail.mihpayid) : txn.payuPaymentId;
    txn.paymentMode = detail.mode ? String(detail.mode) : txn.paymentMode;

    const amountMatches =
        Number.isFinite(payuAmount) && Math.abs(payuAmount - txn.amount) <= 0.01;

    if (payuStatus === "success" && amountMatches) {
        txn.status = "success";
        txn.paidAt = txn.paidAt || new Date();
        txn.failureReason = null;
        await txn.save();
        const subscription = await activateSubscriptionForPayU(txn);
        return { verified: true, status: "SUCCESS", subscription, txn };
    }

    if (payuStatus === "failure" || payuStatus === "failed") {
        if (txn.status !== "success") {
            txn.status = "failed";
            txn.failureReason = String(
                detail.error_Message || detail.field9 || "Payment failed"
            ).slice(0, 200);
        }
        await txn.save();
        return { verified: false, status: "FAILED", message: txn.failureReason, txn };
    }

    await txn.save();
    return {
        verified: false,
        status: "PENDING",
        message: `PayU transaction status: ${payuStatus || "pending"}`,
        txn
    };
};

// =====================================
// PAYU SURL / FURL CALLBACK (PUBLIC)
// =====================================

const handlePayUCallback = async (req, res) => {
    try {
        const config = getPayUConfig(req);
        const body = req.body || {};
        const txnid = String(body.txnid || "").trim();
        const status = String(body.status || "").trim().toLowerCase();
        const receivedHash = String(body.hash || "").trim();
        const key = String(body.key || "").trim();
        const amount = String(body.amount || "").trim();
        const productinfo = String(body.productinfo || "");
        const firstname = String(body.firstname || "");
        const email = String(body.email || "");
        const udf1 = String(body.udf1 || "");
        const udf2 = String(body.udf2 || "");
        const udf3 = String(body.udf3 || "");
        const udf4 = String(body.udf4 || "");
        const udf5 = String(body.udf5 || "");
        const additionalCharges = String(body.additionalCharges || "").trim();

        let hashValid = false;
        if (config.configured && txnid && receivedHash && key === config.key) {
            // Official PayU reverse hash formula:
            // [additionalCharges|]SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
            const baseReverse = `${config.salt}|${status}||||||${udf5}|${udf4}|${udf3}|${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`;
            const reverseString = additionalCharges
                ? `${additionalCharges}|${baseReverse}`
                : baseReverse;
            const expectedHash = sha512Hex(reverseString);
            hashValid = safeHexEqual(expectedHash, receivedHash);
        }

        let isSuccess = hashValid && status === "success";
        if (txnid) {
            const txn = await PayUTransaction.findOne({ transactionId: txnid });
            if (txn) {
                if (hashValid && Math.abs(Number(amount) - txn.amount) <= 0.01) {
                    txn.lastCheckedAt = new Date();
                    txn.rawStatus = status;
                    if (body.mihpayid) txn.payuPaymentId = String(body.mihpayid);
                    if (body.mode) txn.paymentMode = String(body.mode);

                    if (status === "success") {
                        txn.status = "success";
                        txn.paidAt = txn.paidAt || new Date();
                        txn.failureReason = null;
                        await txn.save();
                        await activateSubscriptionForPayU(txn);
                        isSuccess = true;
                    } else if (status === "failure" || status === "failed") {
                        if (txn.status !== "success") {
                            txn.status = "failed";
                            txn.failureReason = String(
                                body.error_Message || body.field9 || "Payment failed"
                            ).slice(0, 200);
                        }
                        await txn.save();
                    } else {
                        await txn.save();
                    }
                } else if (config.configured) {
                    // Fallback: verify directly with PayU server (handles Paytm/UPI intent format differences)
                    const verified = await verifyAndUpdatePayUTransaction(txn, config);
                    isSuccess = verified.verified === true;
                }
            }
        }
        const heading = isSuccess ? "Payment Successful" : "Payment Status Received";
        const color = isSuccess ? "#1B5E20" : "#B71C1C";
        const detail = isSuccess
            ? `Transaction ${escapeHtml(txnid)} verified.`
            : `Transaction ${escapeHtml(txnid || "N/A")} status: ${escapeHtml(status || "unknown")}.`;

        // Official PayU CheckoutPro / CustomBrowser JS bridge payload (closes CheckoutActivity cleanly)
        const safePayloadJson = JSON.stringify({
            txnid,
            status: isSuccess ? "success" : status || "failure",
            mihpayid: body.mihpayid ? String(body.mihpayid) : "",
            amount,
            mode: body.mode ? String(body.mode) : "",
            verified: isSuccess
        })
            .replace(/</g, "\\u003c")
            .replace(/>/g, "\\u003e")
            .replace(/&/g, "\\u0026");

        const bridgeFn = isSuccess ? "onSuccess" : "onFailure";

        return res
            .status(200)
            .set("Content-Type", "text/html; charset=utf-8")
            .send(
                `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Divine Bhakti - PayU</title></head><body style="font-family:sans-serif;text-align:center;padding:40px 20px;background:#FFF8F0;color:#222;"><h2 style="color:${color};">${heading}</h2><p>${detail}</p><p style="color:#666;font-size:13px;">Returning to Divine Bhakti app...</p><script>try{if(window.PayU&&typeof window.PayU.${bridgeFn}==='function'){window.PayU.${bridgeFn}(${JSON.stringify(safePayloadJson)});}}catch(e){}</script></body></html>`
            );
    } catch (error) {
        console.error("PayU Callback Error:", error);
        return res.status(200).send("OK");
    }
};

module.exports = {
    getPayUConfig,
    getPayUConfigStatus,
    createPayUOrder,
    generatePayUHash,
    verifyPayUPayment,
    verifyAndUpdatePayUTransaction,
    handlePayUCallback
};
