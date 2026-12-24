const mongoose = require("mongoose");

const globalJaapSchema = new mongoose.Schema(
    {
        key: { type: String, required: true, unique: true, default: "ram_naam_mahasankalp" },
        totalCount: { type: Number, default: 10482915, min: 0 },
        targetCount: { type: Number, default: 11100000, min: 1 },
        contributorsCount: { type: Number, default: 14280, min: 0 }
    },
    { timestamps: true }
);

module.exports = mongoose.model("GlobalJaap", globalJaapSchema);
