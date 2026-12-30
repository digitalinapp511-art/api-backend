const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getMetaConfig, sendMetaEvent } = require("../utils/metaCapi");

const ALLOWED_EVENTS = new Set([
    "AppLaunch",
    "CompleteRegistration",
    "Login",
    "ViewContent",
    "Search",
    "InitiateCheckout",
    "Subscribe",
    "StartTrial",
    "Purchase",
    "AddToWishlist",
    "Contact"
]);

const resolveOptionalUser = async (req) => {
    try {
        const auth = req.headers.authorization || "";
        if (!auth.startsWith("Bearer ") || !process.env.JWT_SECRET) return null;
        const token = auth.slice(7).trim();
        if (!token) return null;
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id || decoded._id || decoded.userId;
        if (!userId) return null;
        return await User.findById(userId).select("name email phone").lean();
    } catch {
        return null;
    }
};

// GET /api/meta/status (safe public status — never exposes token)
const getMetaStatus = (req, res) => {
    const config = getMetaConfig();
    return res.status(200).json({
        success: true,
        configured: config.configured,
        datasetIdSet: Boolean(config.datasetId),
        accessTokenSet: Boolean(config.accessToken),
        apiVersion: config.apiVersion,
        testMode: Boolean(config.testEventCode)
    });
};

// POST /api/meta/event (called from Flutter MetaEventService for deduplicated CAPI tracking)
const trackMetaEvent = async (req, res) => {
    try {
        const {
            eventName,
            eventId,
            customData,
            email,
            phone,
            name,
            userId,
            madid,
            appVersion
        } = req.body || {};

        const cleanName = String(eventName || "").trim();
        if (!cleanName || !ALLOWED_EVENTS.has(cleanName)) {
            return res.status(400).json({
                success: false,
                message: `Unsupported or missing eventName: ${cleanName}`
            });
        }

        const authedUser = await resolveOptionalUser(req);
        const result = await sendMetaEvent({
            eventName: cleanName,
            eventId,
            req,
            appVersion: String(appVersion || "1.0.8").slice(0, 20),
            user: {
                userId: authedUser?._id || userId,
                email: authedUser?.email || email,
                phone: authedUser?.phone || phone,
                name: authedUser?.name || name,
                madid
            },
            customData: customData && typeof customData === "object" ? customData : {}
        });

        return res.status(200).json({
            success: true,
            sent: result.sent,
            eventId: result.eventId || eventId || null,
            reason: result.reason || null
        });
    } catch (error) {
        console.error("Track Meta Event Error:", error);
        return res.status(200).json({ success: false, sent: false });
    }
};

// POST /api/meta/test (Admin-only smoke test to verify Meta Events Manager connection)
const sendMetaTestEvent = async (req, res) => {
    try {
        const config = getMetaConfig();
        if (!config.configured) {
            return res.status(503).json({
                success: false,
                message:
                    "Meta CAPI not configured. Add META_DATASET_ID and META_ACCESS_TOKEN in Hostinger Environment Variables."
            });
        }

        const testCode = String(req.body?.testEventCode || config.testEventCode || "").trim();
        const result = await sendMetaEvent({
            eventName: "ViewContent",
            eventId: `admin_test_${Date.now()}`,
            req,
            forceTestCode: testCode,
            user: {
                email: req.body?.email || process.env.ADMIN_EMAIL || "test@divinebhakti.app",
                name: "Admin Test"
            },
            customData: {
                content_type: "test",
                content_name: "Divine Bhakti Meta CAPI Test"
            }
        });

        return res.status(result.sent ? 200 : 502).json({
            success: result.sent,
            ...result
        });
    } catch (error) {
        console.error("Send Meta Test Event Error:", error);
        return res.status(500).json({ success: false, message: "Test event failed" });
    }
};

module.exports = {
    getMetaStatus,
    trackMetaEvent,
    sendMetaTestEvent
};
