const mongoose = require("mongoose");

const aiQuotaUsageSchema = new mongoose.Schema(
    {
        subjectKey: {
            type: String,
            required: true
        },
        dateKey: {
            type: String,
            required: true
        },
        count: {
            type: Number,
            default: 0,
            min: 0
        },
        expiresAt: {
            type: Date,
            default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
    },
    { timestamps: true }
);

aiQuotaUsageSchema.index({ subjectKey: 1, dateKey: 1 }, { unique: true });
aiQuotaUsageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("AiQuotaUsage", aiQuotaUsageSchema);
