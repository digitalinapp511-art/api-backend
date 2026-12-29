const jwt = require("jsonwebtoken");
const AppConfig = require("../models/AppConfig");
const Subscription = require("../models/Subscription");
const AiQuotaUsage = require("../models/AiQuotaUsage");

let cachedConfig = null;
let cacheExpiresAt = 0;

const getTodayKey = () => new Date().toISOString().slice(0, 10);

const getAppPolicyConfig = async () => {
    const now = Date.now();
    if (cachedConfig && now < cacheExpiresAt) {
        return cachedConfig;
    }
    try {
        const doc = await AppConfig.findOne({ configKey: "main" }).lean();
        cachedConfig = {
            aiRequiresSubscription:
                doc?.aiRequiresSubscription === undefined
                    ? true
                    : Boolean(doc.aiRequiresSubscription),
            dailyFreeAiLimit: Number.isInteger(doc?.dailyFreeAiLimit)
                ? doc.dailyFreeAiLimit
                : 0
        };
    } catch {
        cachedConfig = {
            aiRequiresSubscription: true,
            dailyFreeAiLimit: 0
        };
    }
    cacheExpiresAt = now + 30 * 1000;
    return cachedConfig;
};

const clearPolicyCache = () => {
    cachedConfig = null;
    cacheExpiresAt = 0;
};

const extractOptionalUserId = (req) => {
    try {
        const authHeader = req.headers.authorization || "";
        if (!authHeader.startsWith("Bearer ") || !process.env.JWT_SECRET) {
            return null;
        }
        const token = authHeader.slice(7).trim();
        if (!token) return null;
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        return decoded.id || decoded._id || decoded.userId || null;
    } catch {
        return null;
    }
};

const hasActiveSubscription = async (userId) => {
    if (!userId) return false;
    const sub = await Subscription.findOne({
        userId,
        status: "active",
        endDate: { $gt: new Date() }
    })
        .select("_id")
        .lean();
    return Boolean(sub);
};

/**
 * Protects AI generation endpoints:
 * - Allows unlimited if Admin set aiRequiresSubscription = false
 * - Allows unlimited if authenticated user has an active Subscription
 * - Otherwise enforces dailyFreeAiLimit per user (or per IP for guests)
 * - Returns HTTP 402 with code "SUBSCRIPTION_REQUIRED" when limit reached
 */
const aiAccessMiddleware = async (req, res, next) => {
    try {
        const policy = await getAppPolicyConfig();
        if (!policy.aiRequiresSubscription) {
            return next();
        }

        const userId = extractOptionalUserId(req);
        if (userId && (await hasActiveSubscription(userId))) {
            req.aiAccess = { isSubscribed: true, unlimited: true };
            return next();
        }

        const limit = policy.dailyFreeAiLimit;
        if (limit <= 0) {
            return res.status(402).json({
                success: false,
                code: "SUBSCRIPTION_REQUIRED",
                message:
                    "AI सुविधा का उपयोग करने के लिए कृपया AI Premium Subscription लें।",
                limit: 0,
                used: 0,
                remaining: 0
            });
        }

        const clientIp =
            (req.headers["x-forwarded-for"] || "")
                .toString()
                .split(",")[0]
                .trim() ||
            req.ip ||
            "anon";
        const subjectKey = userId ? `user:${userId}` : `ip:${clientIp}`;
        const dateKey = getTodayKey();

        const current = await AiQuotaUsage.findOne({ subjectKey, dateKey }).lean();
        const usedSoFar = current?.count || 0;

        if (usedSoFar >= limit) {
            return res.status(402).json({
                success: false,
                code: "SUBSCRIPTION_REQUIRED",
                message: `आज के ${limit} फ्री AI अवसर समाप्त हो गए हैं। Unlimited उपयोग के लिए AI Premium सब्सक्राइब करें!`,
                limit,
                used: usedSoFar,
                remaining: 0
            });
        }

        const updated = await AiQuotaUsage.findOneAndUpdate(
            { subjectKey, dateKey },
            {
                $inc: { count: 1 },
                $setOnInsert: {
                    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                }
            },
            { upsert: true, new: true }
        ).lean();

        const usedAfter = updated?.count || usedSoFar + 1;
        req.aiAccess = {
            isSubscribed: false,
            limit,
            used: usedAfter,
            remaining: Math.max(0, limit - usedAfter)
        };
        res.set("X-AI-Quota-Limit", String(limit));
        res.set("X-AI-Quota-Remaining", String(Math.max(0, limit - usedAfter)));
        return next();
    } catch (error) {
        console.error("AI Access Middleware Error:", error);
        return next();
    }
};

module.exports = {
    aiAccessMiddleware,
    getAppPolicyConfig,
    clearPolicyCache,
    hasActiveSubscription,
    getTodayKey
};
