const AppConfig = require("../models/AppConfig");
const AiQuotaUsage = require("../models/AiQuotaUsage");
const Subscription = require("../models/Subscription");
const Plan = require("../models/Plan");
const UserProgress = require("../models/UserProgress");
const {
    hasActiveSubscription,
    getTodayKey
} = require("../middleware/aiAccessMiddleware");

const getSettings = async () => {
    const doc = await AppConfig.findOne({ configKey: "main" }).lean();
    return {
        aiRequiresSubscription:
            doc?.aiRequiresSubscription === undefined
                ? true
                : Boolean(doc.aiRequiresSubscription),
        dailyFreeAiLimit: Number.isInteger(doc?.dailyFreeAiLimit)
            ? doc.dailyFreeAiLimit
            : 0,
        referralThreshold: Number.isInteger(doc?.referralThreshold)
            ? doc.referralThreshold
            : 5,
        referralRewardDays: Number.isInteger(doc?.referralRewardDays)
            ? doc.referralRewardDays
            : 7
    };
};

// GET /api/subscription/quota
const getAiQuotaStatus = async (req, res) => {
    try {
        const userId = req.user._id;
        const [settings, isSubscribed, usage, progress] = await Promise.all([
            getSettings(),
            hasActiveSubscription(userId),
            AiQuotaUsage.findOne({
                subjectKey: `user:${userId}`,
                dateKey: getTodayKey()
            }).lean(),
            UserProgress.findOne({ user: userId })
                .select("referralCount referralPassClaimedCount")
                .lean()
        ]);

        const usedToday = usage?.count || 0;
        const remainingToday = isSubscribed || !settings.aiRequiresSubscription
            ? 9999
            : Math.max(0, settings.dailyFreeAiLimit - usedToday);

        const referralCount = progress?.referralCount || 0;
        const claimedCount = progress?.referralPassClaimedCount || 0;
        const threshold = settings.referralThreshold;
        const eligibleRewards = Math.floor(referralCount / threshold);
        const canClaimReferralPass = eligibleRewards > claimedCount;

        return res.status(200).json({
            success: true,
            isSubscribed,
            aiRequiresSubscription: settings.aiRequiresSubscription,
            dailyLimit: settings.dailyFreeAiLimit,
            usedToday,
            remainingToday,
            referral: {
                referralCount,
                threshold,
                rewardDays: settings.referralRewardDays,
                claimedCount,
                canClaim: canClaimReferralPass,
                remainingToUnlock: Math.max(
                    0,
                    (claimedCount + 1) * threshold - referralCount
                )
            }
        });
    } catch (error) {
        console.error("Get AI Quota Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load AI quota"
        });
    }
};

// POST /api/subscription/claim-referral-pass
const claimReferralPass = async (req, res) => {
    try {
        const userId = req.user._id;
        const settings = await getSettings();
        const progress = await UserProgress.findOne({ user: userId });

        const referralCount = progress?.referralCount || 0;
        const claimedCount = progress?.referralPassClaimedCount || 0;
        const eligible = Math.floor(referralCount / settings.referralThreshold);

        if (!progress || eligible <= claimedCount) {
            const need = Math.max(
                1,
                (claimedCount + 1) * settings.referralThreshold - referralCount
            );
            return res.status(400).json({
                success: false,
                message: `Free ${settings.referralRewardDays}-day AI Pass ke liye ${need} aur doston ko invite karein!`
            });
        }

        // Pick any plan for reference (fallback to first plan in DB)
        let plan =
            (await Plan.findOne({ isActive: true }).sort({ amount: 1 })) ||
            (await Plan.findOne());
        if (!plan) {
            plan = await Plan.create({
                name: "Referral Reward Pass",
                code: "REFERRAL_PASS",
                amount: 1,
                durationDays: settings.referralRewardDays,
                description: "Free AI Pass unlocked by referring friends",
                isActive: false
            });
        }

        // Extend active subscription if already exists, else create a new manual one
        const active = await Subscription.findOne({
            userId,
            status: "active",
            endDate: { $gt: new Date() }
        });

        let subscription;
        if (active) {
            const newEnd = new Date(active.endDate);
            newEnd.setDate(newEnd.getDate() + settings.referralRewardDays);
            active.endDate = newEnd;
            subscription = await active.save();
        } else {
            const startDate = new Date();
            const endDate = new Date(startDate);
            endDate.setDate(endDate.getDate() + settings.referralRewardDays);
            subscription = await Subscription.create({
                userId,
                planId: plan._id,
                gateway: "manual",
                startDate,
                endDate,
                status: "active"
            });
        }

        progress.referralPassClaimedCount = claimedCount + 1;
        await progress.save();

        return res.status(200).json({
            success: true,
            message: `बधाई! आपको ${settings.referralRewardDays} दिन का FREE AI Premium Pass मिल गया है!`,
            subscription: {
                id: subscription._id,
                endDate: subscription.endDate,
                status: subscription.status
            }
        });
    } catch (error) {
        console.error("Claim Referral Pass Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to claim referral reward pass"
        });
    }
};

module.exports = {
    getAiQuotaStatus,
    claimReferralPass
};
