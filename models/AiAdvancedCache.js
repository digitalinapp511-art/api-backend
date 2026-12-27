const mongoose = require("mongoose");

const aiAdvancedCacheSchema = new mongoose.Schema(
    {
        cacheKey: { type: String, unique: true, required: true },
        feature: {
            type: String,
            enum: ["kids_story", "puja_planner", "dream", "muhurat", "festival_card", "rag"],
            required: true
        },
        payload: { type: mongoose.Schema.Types.Mixed, required: true },
        source: { type: String, default: "fallback" }
    },
    { timestamps: true }
);

module.exports = mongoose.model("AiAdvancedCache", aiAdvancedCacheSchema);
