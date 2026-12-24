const mongoose = require("mongoose");

const vratKathaSchema = new mongoose.Schema(
    {
        slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
        title: { type: String, required: true, trim: true },
        day: { type: String, required: true, trim: true },
        imageUrl: { type: String, default: "", trim: true },
        katha: { type: String, required: true },
        vidhi: { type: [String], default: [] },
        samagri: { type: [String], default: [] },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("VratKatha", vratKathaSchema);
