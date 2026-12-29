const AppConfig = require("../models/AppConfig");
const { clearPolicyCache } = require("../middleware/aiAccessMiddleware");

const DEFAULT_PLAY_STORE_URL =
    "https://play.google.com/store/apps/details?id=in.digitalinapp.divinebhakti&hl=en_IN";

const getOrCreateConfig = async () => {
    let config = await AppConfig.findOne({ configKey: "main" });
    if (!config) {
        config = await AppConfig.create({
            configKey: "main",
            playStoreUrl: DEFAULT_PLAY_STORE_URL
        });
    }
    return config;
};

const formatConfig = (config) => ({
    latestVersion: config.latestVersion,
    latestBuildNumber: config.latestBuildNumber,
    minBuildNumber: config.minBuildNumber,
    isUpdateApproved: Boolean(config.isUpdateApproved),
    forceUpdate: Boolean(config.forceUpdate),
    updateTitle: config.updateTitle,
    updateMessage: config.updateMessage,
    releaseNotes: config.releaseNotes || "",
    playStoreUrl: config.playStoreUrl || DEFAULT_PLAY_STORE_URL,
    aiRequiresSubscription:
        config.aiRequiresSubscription === undefined
            ? true
            : Boolean(config.aiRequiresSubscription),
    dailyFreeAiLimit:
        Number.isInteger(config.dailyFreeAiLimit) ? config.dailyFreeAiLimit : 0,
    referralThreshold:
        Number.isInteger(config.referralThreshold) ? config.referralThreshold : 5,
    referralRewardDays:
        Number.isInteger(config.referralRewardDays) ? config.referralRewardDays : 7,
    updatedAt: config.updatedAt
});

// Public endpoint consumed by Flutter app
const getPublicAppConfig = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        return res.status(200).json({
            success: true,
            config: formatConfig(config)
        });
    } catch (error) {
        console.error("Get Public AppConfig Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load app configuration"
        });
    }
};

// Admin GET
const getAdminAppConfig = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        return res.status(200).json({
            success: true,
            config: formatConfig(config)
        });
    } catch (error) {
        console.error("Get Admin AppConfig Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load app configuration"
        });
    }
};

// Admin PUT
const updateAdminAppConfig = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        const body = req.body || {};

        if (body.latestVersion !== undefined) {
            const v = String(body.latestVersion).trim().slice(0, 30);
            if (!v) {
                return res.status(400).json({
                    success: false,
                    message: "latestVersion cannot be empty"
                });
            }
            config.latestVersion = v;
        }

        if (body.latestBuildNumber !== undefined) {
            const build = Number(body.latestBuildNumber);
            if (!Number.isInteger(build) || build < 1) {
                return res.status(400).json({
                    success: false,
                    message: "latestBuildNumber must be a positive integer"
                });
            }
            config.latestBuildNumber = build;
        }

        if (body.minBuildNumber !== undefined) {
            const minBuild = Number(body.minBuildNumber);
            if (!Number.isInteger(minBuild) || minBuild < 1) {
                return res.status(400).json({
                    success: false,
                    message: "minBuildNumber must be a positive integer"
                });
            }
            config.minBuildNumber = minBuild;
        }

        if (body.isUpdateApproved !== undefined) {
            config.isUpdateApproved = Boolean(body.isUpdateApproved);
        }

        if (body.forceUpdate !== undefined) {
            config.forceUpdate = Boolean(body.forceUpdate);
        }

        if (body.updateTitle !== undefined) {
            config.updateTitle = String(body.updateTitle).trim().slice(0, 120);
        }

        if (body.updateMessage !== undefined) {
            config.updateMessage = String(body.updateMessage).trim().slice(0, 600);
        }

        if (body.releaseNotes !== undefined) {
            config.releaseNotes = String(body.releaseNotes).trim().slice(0, 1000);
        }

        if (body.playStoreUrl !== undefined) {
            const url = String(body.playStoreUrl).trim();
            if (url && !/^https?:\/\//i.test(url)) {
                return res.status(400).json({
                    success: false,
                    message: "playStoreUrl must start with https:// or http://"
                });
            }
            config.playStoreUrl = url || DEFAULT_PLAY_STORE_URL;
        }

        if (body.aiRequiresSubscription !== undefined) {
            config.aiRequiresSubscription = Boolean(body.aiRequiresSubscription);
        }

        if (body.dailyFreeAiLimit !== undefined) {
            const limit = Number(body.dailyFreeAiLimit);
            if (!Number.isInteger(limit) || limit < 0 || limit > 100) {
                return res.status(400).json({
                    success: false,
                    message: "dailyFreeAiLimit must be an integer between 0 and 100"
                });
            }
            config.dailyFreeAiLimit = limit;
        }

        if (body.referralThreshold !== undefined) {
            const threshold = Number(body.referralThreshold);
            if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100) {
                return res.status(400).json({
                    success: false,
                    message: "referralThreshold must be an integer between 1 and 100"
                });
            }
            config.referralThreshold = threshold;
        }

        if (body.referralRewardDays !== undefined) {
            const days = Number(body.referralRewardDays);
            if (!Number.isInteger(days) || days < 1 || days > 365) {
                return res.status(400).json({
                    success: false,
                    message: "referralRewardDays must be an integer between 1 and 365"
                });
            }
            config.referralRewardDays = days;
        }

        await config.save();
        clearPolicyCache();

        return res.status(200).json({
            success: true,
            message: config.isUpdateApproved
                ? `Update popup approved for v${config.latestVersion} (Build ${config.latestBuildNumber})`
                : "App update configuration saved (popup paused)",
            config: formatConfig(config)
        });
    } catch (error) {
        console.error("Update Admin AppConfig Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update app configuration"
        });
    }
};

module.exports = {
    getPublicAppConfig,
    getAdminAppConfig,
    updateAdminAppConfig
};
