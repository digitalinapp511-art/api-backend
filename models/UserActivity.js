const mongoose = require("mongoose");

const userActivitySchema = new mongoose.Schema(
    {
        userId: { type: String, default: "", index: true },
        userName: { type: String, default: "Guest" },
        eventType: {
            type: String,
            enum: [
                "screen_view",
                "content_view",
                "favorite",
                "download",
                "share",
                "ai_use",
                "audio_play",
                "reel_like",
                "mandir_action",
                "jaap"
            ],
            required: true,
            index: true
        },
        screen: { type: String, default: "", maxlength: 100 },
        itemId: { type: String, default: "", maxlength: 100 },
        itemTitle: { type: String, default: "", maxlength: 200 },
        category: { type: String, default: "", maxlength: 60 },
        createdAt: {
            type: Date,
            default: Date.now,
            index: { expires: 60 * 60 * 24 * 90 } // Auto-clean after 90 days
        }
    },
    { versionKey: false }
);

module.exports = mongoose.model("UserActivity", userActivitySchema);
