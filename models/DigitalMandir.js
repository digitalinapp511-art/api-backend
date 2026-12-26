const mongoose = require("mongoose");

const deitySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        title: { type: String, required: true, trim: true },
        emoji: { type: String, default: "🕉️", trim: true },
        imageUrl: { type: String, default: "", trim: true },
        mantra: { type: String, default: "", trim: true },
        aartiAudioUrl: { type: String, default: "", trim: true },
        bellAudioUrl: { type: String, default: "", trim: true },
        order: { type: Number, default: 0 },
        isActive: { type: Boolean, default: true }
    },
    { _id: true }
);

const flowerOptionSchema = new mongoose.Schema(
    {
        label: { type: String, required: true, trim: true },
        emoji: { type: String, required: true, trim: true },
        isEnabled: { type: Boolean, default: true }
    },
    { _id: false }
);

const digitalMandirSchema = new mongoose.Schema(
    {
        key: { type: String, unique: true, default: "main_mandir" },
        headerTitle: { type: String, default: "डिजिटल मंदिर दर्शन एवं आरती 🪔", trim: true },
        bellEnabled: { type: Boolean, default: true },
        shankhEnabled: { type: Boolean, default: true },
        flowerShowerEnabled: { type: Boolean, default: true },
        pujaThaliEnabled: { type: Boolean, default: true },
        aartiEnabled: { type: Boolean, default: true },
        defaultFlower: { type: String, default: "🌹", trim: true },
        defaultDiya: { type: Boolean, default: true },
        defaultAgarbatti: { type: Boolean, default: true },
        bellAudioUrl: { type: String, default: "", trim: true },
        shankhAudioUrl: { type: String, default: "", trim: true },
        aartiAudioUrl: { type: String, default: "", trim: true },
        flowers: { type: [flowerOptionSchema], default: [] },
        deities: { type: [deitySchema], default: [] },
        totalBellRings: { type: Number, default: 0 },
        totalShankhPlays: { type: Number, default: 0 },
        totalFlowerOfferings: { type: Number, default: 0 },
        totalAartis: { type: Number, default: 0 }
    },
    { timestamps: true }
);

module.exports = mongoose.model("DigitalMandir", digitalMandirSchema);
