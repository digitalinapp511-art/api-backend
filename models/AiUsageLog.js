const mongoose = require("mongoose");

const aiUsageLogSchema = new mongoose.Schema(
    {
        usageKey: { type: String, unique: true, required: true },
        dateKey: { type: String, required: true },
        actorId: { type: String, required: true },
        feature: { type: String, default: "ai_studio" },
        count: { type: Number, default: 0 }
    },
    { timestamps: true }
);

module.exports = mongoose.model("AiUsageLog", aiUsageLogSchema);
