const mongoose = require("mongoose");

const aiBriefingCacheSchema = new mongoose.Schema(
    {
        cacheKey: { type: String, unique: true, required: true },
        dateKey: { type: String, required: true },
        rashi: { type: String, required: true },
        ishtaDevta: { type: String, required: true },
        panchangSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
        briefingText: { type: String, required: true },
        recommendedChalisa: { type: String, default: "" },
        recommendedMantra: { type: String, default: "" },
        shlokaText: { type: String, default: "" },
        source: { type: String, default: "fallback" }
    },
    { timestamps: true }
);

module.exports = mongoose.model("AiBriefingCache", aiBriefingCacheSchema);
