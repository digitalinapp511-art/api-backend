const mongoose = require("mongoose");

const posterTemplateSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        quote: { type: String, required: true, trim: true },
        category: { type: String, default: "Suvichar", trim: true },
        imageUrl: { type: String, required: true, trim: true },
        frameStyle: {
            type: String,
            enum: ["royal_gold", "saffron", "dark_glass"],
            default: "royal_gold"
        },
        order: { type: Number, default: 0 },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("PosterTemplate", posterTemplateSchema);
