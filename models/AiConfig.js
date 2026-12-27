const mongoose = require("mongoose");

const aiConfigSchema = new mongoose.Schema(
    {
        key: { type: String, unique: true, default: "main_ai_config" },
        voiceJaapEnabled: { type: Boolean, default: true },
        pronunciationCoachEnabled: { type: Boolean, default: true },
        morningBriefingEnabled: { type: Boolean, default: true },
        aiStudioEnabled: { type: Boolean, default: true },
        moodSearchEnabled: { type: Boolean, default: true },
        shlokaScannerEnabled: { type: Boolean, default: true },
        dailyStudioFreeLimit: { type: Number, default: 1, min: 0, max: 50 },
        bhaktiPlusLabel: {
            type: String,
            default: "Bhakti Plus (₹49/माह) — असीमित HD AI कार्ड्स"
        },
        blockedKeywords: {
            type: [String],
            default: [
                "suicide",
                "self-harm",
                "kill",
                "bomb",
                "hack",
                "porn",
                "nude",
                "nsfw",
                "drugs",
                "abuse"
            ]
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("AiConfig", aiConfigSchema);
