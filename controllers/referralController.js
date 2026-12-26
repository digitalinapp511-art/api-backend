const UserProgress = require("../models/UserProgress");

const generateReferralCode = (userId) => {
    const tail = String(userId || "").slice(-4).toUpperCase();
    const rand = Math.floor(100 + Math.random() * 900);
    return `DB${tail}${rand}`.slice(0, 9);
};

const ensureReferralCode = async (userId) => {
    let progress = await UserProgress.findOneAndUpdate(
        { user: userId },
        { $setOnInsert: { user: userId } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    if (!progress.referralCode) {
        let code = generateReferralCode(userId);
        // Ensure uniqueness with quick retry
        const exists = await UserProgress.exists({ referralCode: code });
        if (exists) code = generateReferralCode(`${userId}${Date.now()}`);
        progress.referralCode = code;
        await progress.save();
    }
    return progress;
};

const badgeFor = (points = 0, referrals = 0) => {
    if (points >= 1000 || referrals >= 10) return "महा-भक्त";
    if (points >= 300 || referrals >= 3) return "प्रेरक साधक";
    if (points >= 100 || referrals >= 1) return "नियमित उपासक";
    return "भक्त";
};

// User: Get own referral code & invite stats
exports.getMyReferral = async (req, res) => {
    try {
        const progress = await ensureReferralCode(req.user._id);
        return res.status(200).json({
            success: true,
            referralCode: progress.referralCode,
            referralCount: progress.referralCount || 0,
            hasAppliedReferral: Boolean(progress.referredBy),
            punyaPoints: progress.punyaPoints || 0,
            jaapTotal: progress.jaapTotal || 0,
            badge: badgeFor(progress.punyaPoints, progress.referralCount)
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// User: Apply a friend's referral code (+108 referrer, +51 self)
exports.applyReferralCode = async (req, res) => {
    try {
        const code = String((req.body || {}).code || "").trim().toUpperCase();
        if (!code) {
            return res.status(400).json({
                success: false,
                message: "Referral code is required"
            });
        }

        const me = await ensureReferralCode(req.user._id);
        if (me.referredBy) {
            return res.status(400).json({
                success: false,
                message: "You have already applied a referral code"
            });
        }
        if (me.referralCode === code) {
            return res.status(400).json({
                success: false,
                message: "You cannot use your own referral code"
            });
        }

        const referrer = await UserProgress.findOne({ referralCode: code });
        if (!referrer) {
            return res.status(404).json({
                success: false,
                message: "Invalid referral code"
            });
        }

        me.referredBy = referrer.user;
        me.punyaPoints = (me.punyaPoints || 0) + 51;
        await me.save();

        await UserProgress.findByIdAndUpdate(referrer._id, {
            $inc: { referralCount: 1, punyaPoints: 108 }
        });

        return res.status(200).json({
            success: true,
            message: "Referral code applied! +51 Punya Points earned.",
            punyaPoints: me.punyaPoints,
            bonus: 51
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Public: Weekly / Top Devotees Referral & Punya Leaderboard
exports.getWeeklyLeaderboard = async (req, res) => {
    try {
        const top = await UserProgress.find({
            $or: [
                { punyaPoints: { $gt: 0 } },
                { referralCount: { $gt: 0 } },
                { jaapTotal: { $gt: 0 } }
            ]
        })
            .sort({ punyaPoints: -1, referralCount: -1, jaapTotal: -1 })
            .limit(25)
            .populate("user", "name");

        const leaderboard = top.map((entry, idx) => ({
            rank: idx + 1,
            name: entry.user?.name || "भक्त",
            punyaPoints: entry.punyaPoints || 0,
            referralCount: entry.referralCount || 0,
            jaapTotal: entry.jaapTotal || 0,
            badge: badgeFor(entry.punyaPoints, entry.referralCount)
        }));

        return res.status(200).json({
            success: true,
            count: leaderboard.length,
            leaderboard
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
