const mongoose = require("mongoose");

const aiReportSchema = new mongoose.Schema(
    {
        module: {
            type: String,
            enum: [
                "gita_guru",
                "ai_pandit",
                "morning_briefing",
                "pronunciation_coach",
                "ai_studio",
                "mood_search",
                "shloka_scanner",
                "other"
            ],
            default: "other"
        },
        reason: {
            type: String,
            enum: [
                "inaccurate",
                "offensive",
                "harmful",
                "off_topic",
                "wrong_sanskrit",
                "other"
            ],
            default: "inaccurate"
        },
        prompt: { type: String, default: "", maxlength: 1000 },
        output: { type: String, default: "", maxlength: 2500 },
        details: { type: String, default: "", maxlength: 800 },
        userId: { type: String, default: "" },
        status: {
            type: String,
            enum: ["open", "reviewed", "dismissed"],
            default: "open"
        },
        adminNote: { type: String, default: "", maxlength: 600 }
    },
    { timestamps: true }
);

module.exports = mongoose.model("AiReport", aiReportSchema);
