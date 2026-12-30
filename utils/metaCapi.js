const crypto = require("crypto");

const getMetaConfig = () => {
    const datasetId = (
        process.env.META_DATASET_ID ||
        process.env.META_PIXEL_ID ||
        ""
    ).trim();
    const accessToken = (process.env.META_ACCESS_TOKEN || "").trim();
    const apiVersion = (process.env.META_GRAPH_API_VERSION || "v21.0").trim();
    const testEventCode = (process.env.META_TEST_EVENT_CODE || "").trim();
    return {
        datasetId,
        accessToken,
        apiVersion,
        testEventCode,
        configured: Boolean(datasetId && accessToken),
        endpoint: datasetId
            ? `https://graph.facebook.com/${apiVersion}/${datasetId}/events`
            : ""
    };
};

const sha256 = (value) =>
    crypto.createHash("sha256").update(value, "utf8").digest("hex");

const normalizeAndHashEmail = (email) => {
    const clean = String(email || "").trim().toLowerCase();
    return clean && clean.includes("@") ? sha256(clean) : null;
};

const normalizeAndHashPhone = (phone) => {
    let digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return null;
    if (digits.length === 10) digits = `91${digits}`; // Default India country code
    return digits.length >= 10 ? sha256(digits) : null;
};

const normalizeAndHashName = (name) => {
    const clean = String(name || "")
        .trim()
        .toLowerCase()
        .split(/\s+/)[0] || "";
    return clean ? sha256(clean) : null;
};

const normalizeAndHashExternalId = (id) => {
    const clean = String(id || "").trim();
    return clean ? sha256(clean) : null;
};

const getClientIp = (req) => {
    if (!req) return undefined;
    const forwarded = (req.headers?.["x-forwarded-for"] || "")
        .toString()
        .split(",")[0]
        .trim();
    return forwarded || req.ip || req.socket?.remoteAddress || undefined;
};

const buildUserData = ({ req, email, phone, firstName, externalId, madid } = {}) => {
    const userData = {};
    const em = normalizeAndHashEmail(email);
    const ph = normalizeAndHashPhone(phone);
    const fn = normalizeAndHashName(firstName);
    const ext = normalizeAndHashExternalId(externalId);
    const ip = getClientIp(req);
    const ua = req?.headers?.["user-agent"];

    if (em) userData.em = [em];
    if (ph) userData.ph = [ph];
    if (fn) userData.fn = [fn];
    if (ext) userData.external_id = [ext];
    if (ip) userData.client_ip_address = ip;
    if (ua) userData.client_user_agent = String(ua).slice(0, 500);
    if (madid && typeof madid === "string" && madid.length >= 16) {
        userData.madid = madid.trim();
    }

    return userData;
};

/**
 * Sends a server-side event to Meta Conversions API (CAPI) for Mobile App Events.
 * Never throws so core app flows (signup, login, payment) are never blocked.
 */
const sendMetaEvent = async ({
    eventName,
    eventId,
    eventTime,
    user = {},
    customData = {},
    req = null,
    appVersion = "1.0.8",
    platform = "Android",
    forceTestCode = ""
}) => {
    try {
        const config = getMetaConfig();
        if (!config.configured) {
            return { sent: false, reason: "META_CAPI_NOT_CONFIGURED" };
        }
        if (!eventName || typeof eventName !== "string") {
            return { sent: false, reason: "MISSING_EVENT_NAME" };
        }

        const safeEventId =
            String(eventId || "").trim() ||
            `db_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

        const userData = buildUserData({
            req,
            email: user.email,
            phone: user.phone,
            firstName: user.name || user.firstName,
            externalId: user.userId || user.id || user._id,
            madid: user.madid
        });

        const payload = {
            data: [
                {
                    event_name: eventName.trim().slice(0, 64),
                    event_time: Number.isInteger(eventTime)
                        ? eventTime
                        : Math.floor(Date.now() / 1000),
                    event_id: safeEventId.slice(0, 128),
                    action_source: "app",
                    app_data: {
                        advertiser_tracking_enabled: 1,
                        application_tracking_enabled: 1,
                        extinfo: [
                            platform === "iOS" ? "i2" : "a2",
                            "in.digitalinapp.divinebhakti",
                            appVersion,
                            appVersion,
                            "",
                            "",
                            "en_IN",
                            "IST",
                            "",
                            "",
                            "",
                            "",
                            "",
                            "",
                            "",
                            ""
                        ]
                    },
                    user_data: userData,
                    custom_data: customData && typeof customData === "object" ? customData : {}
                }
            ]
        };

        const testCode = (forceTestCode || config.testEventCode || "").trim();
        if (testCode) {
            payload.test_event_code = testCode;
        }

        const url = `${config.endpoint}?access_token=${encodeURIComponent(config.accessToken)}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        let response;
        try {
            response = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
        } finally {
            clearTimeout(timeout);
        }

        const text = await response.text();
        let data = {};
        try {
            data = JSON.parse(text);
        } catch (_) {
            data = { raw: text.slice(0, 200) };
        }

        if (!response.ok) {
            console.warn("Meta CAPI non-200:", response.status, data?.error?.message || text.slice(0, 200));
            return {
                sent: false,
                status: response.status,
                error: data?.error?.message || "Meta Graph API error"
            };
        }

        return {
            sent: true,
            eventId: safeEventId,
            eventsReceived: data?.events_received || 1,
            fbtraceId: data?.fbtrace_id || null
        };
    } catch (error) {
        console.warn("Meta CAPI send failed:", error.message);
        return { sent: false, error: error.message };
    }
};

module.exports = {
    getMetaConfig,
    sendMetaEvent,
    sha256,
    normalizeAndHashEmail,
    normalizeAndHashPhone
};
