const { initializeApp, getApps, cert, applicationDefault } = require("firebase-admin/app");
const { getMessaging } = require("firebase-admin/messaging");
const PushNotificationLog = require("../models/PushNotificationLog");

const VALID_TOPICS = ["all_devotees", "morning_shloka", "evening_aarti", "festival_alerts"];
const VALID_CATEGORIES = ["shloka", "aarti", "festival", "ekadashi", "general"];

let firebaseReady = false;
let firebaseError = "";

const parseServiceAccount = (raw) => {
    let cleaned = String(raw || "").trim();
    if (!cleaned) return null;

    // Strip accidental surrounding quotes from hosting UIs
    if (
        (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
        (cleaned.startsWith('"') && cleaned.endsWith('"'))
    ) {
        cleaned = cleaned.slice(1, -1).trim();
    }

    // If not starting with '{', try Base64 decoding
    if (!cleaned.startsWith("{")) {
        const decoded = Buffer.from(cleaned, "base64").toString("utf8").trim();
        if (decoded.startsWith("{")) {
            cleaned = decoded;
        }
    }

    let parsed;
    try {
        parsed = JSON.parse(cleaned);
    } catch {
        // Handle literal newlines or escaped quotes from env var UIs
        const repaired = cleaned
            .replace(/\r?\n/g, "\\n")
            .replace(/\\"/g, '"');
        parsed = JSON.parse(repaired);
    }

    if (typeof parsed === "string") {
        parsed = JSON.parse(parsed);
    }

    // Normalize double-escaped "\n" in PEM private_key
    if (parsed && typeof parsed.private_key === "string") {
        parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    }

    return parsed;
};

const ensureFirebaseInitialized = () => {
    if (firebaseReady) return true;
    try {
        if (getApps().length > 0) {
            firebaseReady = true;
            firebaseError = "";
            return true;
        }
        const rawInput =
            process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ||
            process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
            "";
        if (String(rawInput).trim()) {
            const parsed = parseServiceAccount(rawInput);
            if (!parsed || !parsed.project_id || !parsed.client_email || !parsed.private_key) {
                firebaseError = "Service account JSON missing required fields (project_id, client_email, private_key)";
                return false;
            }
            initializeApp({
                credential: cert(parsed)
            });
            firebaseReady = true;
            firebaseError = "";
            return true;
        }
        if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
            initializeApp({
                credential: applicationDefault()
            });
            firebaseReady = true;
            firebaseError = "";
            return true;
        }
        firebaseError = "FIREBASE_SERVICE_ACCOUNT_JSON env var is empty or missing";
    } catch (err) {
        firebaseError = String(err?.message || "Invalid Firebase credential format").slice(0, 160);
        console.warn("Firebase Admin init warning:", firebaseError);
    }
    return false;
};

// Public: List recent broadcast notifications (for Flutter & Admin history)
exports.getNotifications = async (req, res) => {
    try {
        const limit = Math.min(Number(req.query.limit) || 30, 100);
        const notifications = await PushNotificationLog.find()
            .sort({ createdAt: -1 })
            .limit(limit);

        const configured = ensureFirebaseInitialized();
        return res.status(200).json({
            success: true,
            firebaseConfigured: configured,
            ...(configured ? {} : { firebaseError }),
            count: notifications.length,
            notifications
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Send broadcast push notification via Firebase Cloud Messaging
exports.sendBroadcast = async (req, res) => {
    try {
        const body = req.body || {};
        const title = String(body.title || "").trim();
        const messageBody = String(body.body || "").trim();
        const topic = VALID_TOPICS.includes(body.topic) ? body.topic : "all_devotees";
        const category = VALID_CATEGORIES.includes(body.category) ? body.category : "general";

        if (!title || !messageBody) {
            return res.status(400).json({
                success: false,
                message: "title and body are required"
            });
        }

        const isReady = ensureFirebaseInitialized();
        let status = "saved_no_firebase";
        let messageId = "";
        let fcmError = "";

        if (isReady) {
            try {
                messageId = await getMessaging().send({
                    topic,
                    notification: {
                        title,
                        body: messageBody
                    },
                    data: {
                        category,
                        topic,
                        click_action: "FLUTTER_NOTIFICATION_CLICK"
                    },
                    android: {
                        priority: "high",
                        notification: {
                            channelId: "divine_bhakti_fcm",
                            sound: "default"
                        }
                    }
                });
                status = "sent";
            } catch (sendErr) {
                status = "failed";
                fcmError = sendErr?.message || "FCM send failed";
                console.error("FCM Send Error:", fcmError);
            }
        }

        const log = await PushNotificationLog.create({
            title,
            body: messageBody,
            topic,
            category,
            status,
            messageId,
            error: fcmError,
            sentBy: req.admin?.email || req.admin?.name || "admin"
        });

        const msg =
            status === "sent"
                ? `Push notification sent to topic '${topic}'!`
                : status === "saved_no_firebase"
                    ? "Notification saved in history. Set FIREBASE_SERVICE_ACCOUNT_JSON on server to deliver live FCM pushes."
                    : `Notification failed to send: ${fcmError}`;

        return res.status(status === "failed" ? 500 : 201).json({
            success: status !== "failed",
            firebaseConfigured: isReady,
            message: msg,
            notification: log
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Delete a notification log entry
exports.deleteNotification = async (req, res) => {
    try {
        const deleted = await PushNotificationLog.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Notification record not found"
            });
        }
        return res.status(200).json({
            success: true,
            message: "Notification deleted"
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
