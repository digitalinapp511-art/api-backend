const mongoose = require("mongoose");

const pushNotificationLogSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        body: { type: String, required: true, trim: true },
        topic: {
            type: String,
            enum: ["all_devotees", "morning_shloka", "evening_aarti", "festival_alerts"],
            default: "all_devotees"
        },
        category: {
            type: String,
            enum: ["shloka", "aarti", "festival", "ekadashi", "general"],
            default: "general"
        },
        status: {
            type: String,
            enum: ["sent", "saved_no_firebase", "failed"],
            default: "sent"
        },
        messageId: { type: String, default: "" },
        error: { type: String, default: "" },
        sentBy: { type: String, default: "admin" }
    },
    { timestamps: true }
);

pushNotificationLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("PushNotificationLog", pushNotificationLogSchema);
