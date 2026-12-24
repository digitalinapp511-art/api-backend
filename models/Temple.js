const mongoose = require("mongoose");

const templeSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true },
        state: { type: String, required: true, trim: true },
        timing: { type: String, default: "06:00 AM - 09:30 PM", trim: true },
        nextAarti: { type: String, default: "07:00 PM", trim: true },
        imageUrl: { type: String, required: true, trim: true },
        liveUrl: { type: String, default: "", trim: true },
        status: {
            type: String,
            enum: ["LIVE", "OPEN", "CLOSED"],
            default: "OPEN"
        },
        order: { type: Number, default: 0 },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Temple", templeSchema);
