const mongoose = require("mongoose");

const downloadEntrySchema = new mongoose.Schema(
    {
        itemId: { type: String, required: true, trim: true },
        title: { type: String, required: true, trim: true },
        subtitle: { type: String, default: "" },
        type: { type: String, enum: ["wallpaper", "bhajan"], default: "bhajan" },
        imageUrl: { type: String, default: "" },
        audioUrl: { type: String, default: "" },
        downloadedAt: { type: Date, default: Date.now }
    },
    { _id: false }
);

const userProgressSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },
        ishtaDevtaName: { type: String, default: "श्री राम" },
        ishtaDevtaMantra: { type: String, default: "जय श्री राम • मर्यादा पुरुषोत्तम" },
        jaapToday: { type: Number, default: 0, min: 0 },
        jaapTotal: { type: Number, default: 0, min: 0 },
        jaapTarget: { type: Number, default: 108, min: 1 },
        jaapStreak: { type: Number, default: 1, min: 1 },
        jaapLastDate: { type: String, default: "" },
        likhitTotal: { type: Number, default: 0, min: 0 },
        likhitPages: { type: Number, default: 0, min: 0 },
        punyaPoints: { type: Number, default: 0, min: 0 },
        sankalpDate: { type: String, default: "" },
        sankalpDone: { type: [String], default: [] },
        quizHighScore: { type: Number, default: 0, min: 0 },
        gitaBookmarkChapter: { type: Number, default: 1, min: 1, max: 18 },
        favorites: { type: [String], default: [] },
        downloads: { type: [downloadEntrySchema], default: [] },
        referralCode: { type: String, unique: true, sparse: true, trim: true },
        referredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        referralCount: { type: Number, default: 0, min: 0 },
        referralPassClaimedCount: { type: Number, default: 0, min: 0 }
    },
    { timestamps: true }
);

module.exports = mongoose.model("UserProgress", userProgressSchema);
