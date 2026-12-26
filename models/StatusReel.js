const mongoose = require("mongoose");

const statusReelSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        quote: { type: String, required: true, trim: true },
        deity: { type: String, default: "All", trim: true },
        imageUrl: { type: String, default: "", trim: true },
        videoUrl: { type: String, default: "", trim: true },
        audioUrl: { type: String, default: "", trim: true },
        likesCount: { type: Number, default: 0 },
        likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("StatusReel", statusReelSchema);
