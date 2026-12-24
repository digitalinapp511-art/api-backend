const mongoose = require("mongoose");

const balSanskarItemSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: ["shloka", "story"],
            required: true
        },
        title: { type: String, required: true, trim: true },
        sanskrit: { type: String, default: "" },
        meaning: { type: String, default: "" },
        text: { type: String, default: "" },
        moral: { type: String, default: "" },
        imageUrl: { type: String, default: "" },
        order: { type: Number, default: 0 },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("BalSanskarItem", balSanskarItemSchema);
