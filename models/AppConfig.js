const mongoose = require("mongoose");

const appConfigSchema = new mongoose.Schema(
    {
        configKey: {
            type: String,
            default: "main",
            unique: true
        },
        latestVersion: {
            type: String,
            default: "1.0.8",
            trim: true
        },
        latestBuildNumber: {
            type: Number,
            default: 9,
            min: 1
        },
        minBuildNumber: {
            type: Number,
            default: 1,
            min: 1
        },
        isUpdateApproved: {
            type: Boolean,
            default: false
        },
        forceUpdate: {
            type: Boolean,
            default: false
        },
        updateTitle: {
            type: String,
            default: "नया अपडेट उपलब्ध है! ✨",
            trim: true
        },
        updateMessage: {
            type: String,
            default:
                "बेहतर अनुभव, नए फीचर्स और सुधारों के लिए कृपया Divine Bhakti ऐप का नया संस्करण Google Play Store से अपडेट करें।",
            trim: true
        },
        releaseNotes: {
            type: String,
            default: "",
            trim: true
        },
        playStoreUrl: {
            type: String,
            default:
                "https://play.google.com/store/apps/details?id=in.digitalinapp.divinebhakti&hl=en_IN",
            trim: true
        },
        aiRequiresSubscription: {
            type: Boolean,
            default: true
        },
        dailyFreeAiLimit: {
            type: Number,
            default: 0,
            min: 0,
            max: 100
        },
        referralThreshold: {
            type: Number,
            default: 5,
            min: 1,
            max: 100
        },
        referralRewardDays: {
            type: Number,
            default: 7,
            min: 1,
            max: 365
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("AppConfig", appConfigSchema);
