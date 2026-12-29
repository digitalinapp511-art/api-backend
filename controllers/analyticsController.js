const UserActivity = require("../models/UserActivity");
const UserProgress = require("../models/UserProgress");
const StatusReel = require("../models/StatusReel");
const Prayer = require("../models/Prayer");
const DigitalMandir = require("../models/DigitalMandir");
const AiAdvancedCache = require("../models/AiAdvancedCache");
const AiBriefingCache = require("../models/AiBriefingCache");

const VALID_TYPES = new Set([
    "screen_view",
    "content_view",
    "favorite",
    "download",
    "share",
    "ai_use",
    "audio_play",
    "reel_like",
    "mandir_action",
    "jaap"
]);

// Public / Devotee: Log an app activity event (non-blocking, safe)
exports.logEvent = async (req, res) => {
    try {
        const b = req.body || {};
        const eventType = VALID_TYPES.has(b.eventType) ? b.eventType : "screen_view";

        await UserActivity.create({
            userId: String(req.user?._id || b.userId || "").slice(0, 100),
            userName: String(req.user?.name || b.userName || "Guest").trim().slice(0, 60) || "Guest",
            eventType,
            screen: String(b.screen || "").trim().slice(0, 100),
            itemId: String(b.itemId || "").trim().slice(0, 100),
            itemTitle: String(b.itemTitle || "").trim().slice(0, 200),
            category: String(b.category || "").trim().slice(0, 60)
        });

        return res.status(201).json({ success: true });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Full analytics dashboard combining live event tracking + existing MongoDB engagement
exports.getDashboard = async (req, res) => {
    try {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        const [
            totalEvents,
            todayEvents,
            weekEvents,
            topScreens,
            topLikedItems,
            topSharedItems,
            topAiTools,
            recentActivity,
            progressDocs,
            topReels,
            topPrayers,
            mandirConfig,
            aiCacheCount,
            briefingCacheCount
        ] = await Promise.all([
            UserActivity.countDocuments(),
            UserActivity.countDocuments({ createdAt: { $gte: startOfToday } }),
            UserActivity.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
            UserActivity.aggregate([
                { $match: { eventType: "screen_view", screen: { $ne: "" } } },
                { $group: { _id: "$screen", count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 12 }
            ]),
            UserActivity.aggregate([
                { $match: { eventType: { $in: ["favorite", "reel_like", "download"] }, itemTitle: { $ne: "" } } },
                { $group: { _id: { title: "$itemTitle", type: "$eventType" }, count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 12 }
            ]),
            UserActivity.aggregate([
                { $match: { eventType: "share" } },
                { $group: { _id: { title: "$itemTitle", screen: "$screen" }, count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]),
            UserActivity.aggregate([
                { $match: { eventType: "ai_use", screen: { $ne: "" } } },
                { $group: { _id: "$screen", count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]),
            UserActivity.find().sort({ createdAt: -1 }).limit(30).lean(),
            UserProgress.find()
                .populate("user", "name email")
                .select("user favorites downloads jaapTotal punyaPoints quizHighScore ishtaDevtaName")
                .lean(),
            StatusReel.find().select("title deity likes createdAt").lean(),
            Prayer.find().select("name city prayer likes createdAt").lean(),
            DigitalMandir.findOne({ key: "main_mandir" })
                .select("totalBellRings totalShankhPlays totalFlowerOfferings totalAartis")
                .lean(),
            AiAdvancedCache.countDocuments(),
            AiBriefingCache.countDocuments()
        ]);

        // Aggregate existing favorites & downloads from UserProgress
        let totalFavorites = 0;
        let totalDownloads = 0;
        const downloadCountMap = new Map();
        const ishtaMap = new Map();

        progressDocs.forEach((p) => {
            totalFavorites += Array.isArray(p.favorites) ? p.favorites.length : 0;
            const deity = p.ishtaDevtaName || "श्री राम";
            ishtaMap.set(deity, (ishtaMap.get(deity) || 0) + 1);
            (p.downloads || []).forEach((d) => {
                totalDownloads += 1;
                const key = `${d.title || "Item"}||${d.type || "bhajan"}`;
                downloadCountMap.set(key, (downloadCountMap.get(key) || 0) + 1);
            });
        });

        const topDownloads = Array.from(downloadCountMap.entries())
            .map(([k, count]) => {
                const [title, type] = k.split("||");
                return { title, type, count };
            })
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);

        const topIshtaDevta = Array.from(ishtaMap.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);

        const likedReels = topReels
            .map((r) => ({
                id: String(r._id),
                title: r.title || "Bhakti Reel",
                deity: r.deity || "",
                likes: Array.isArray(r.likes) ? r.likes.length : 0
            }))
            .sort((a, b) => b.likes - a.likes)
            .slice(0, 8);

        const blessedPrayers = topPrayers
            .map((p) => ({
                id: String(p._id),
                name: p.name || "भक्त",
                city: p.city || "",
                prayer: String(p.prayer || "").slice(0, 120),
                likes: Array.isArray(p.likes) ? p.likes.length : 0
            }))
            .sort((a, b) => b.likes - a.likes)
            .slice(0, 8);

        const topDevotees = progressDocs
            .filter((p) => p.user)
            .sort((a, b) => (b.jaapTotal || 0) + (b.punyaPoints || 0) - ((a.jaapTotal || 0) + (a.punyaPoints || 0)))
            .slice(0, 8)
            .map((p) => ({
                name: p.user?.name || "भक्त",
                email: p.user?.email || "",
                jaapTotal: p.jaapTotal || 0,
                punyaPoints: p.punyaPoints || 0,
                quizHighScore: p.quizHighScore || 0,
                ishtaDevta: p.ishtaDevtaName || "श्री राम"
            }));

        return res.status(200).json({
            success: true,
            kpis: {
                totalEvents,
                todayEvents,
                weekEvents,
                totalFavorites,
                totalDownloads,
                aiCachedInteractions: aiCacheCount + briefingCacheCount
            },
            topScreens: topScreens.map((s) => ({ name: s._id, count: s.count })),
            topLikedItems: topLikedItems.map((i) => ({
                title: i._id.title,
                type: i._id.type,
                count: i.count
            })),
            topSharedItems: topSharedItems.map((s) => ({
                title: s._id.title || s._id.screen || "Shared Content",
                count: s.count
            })),
            topAiTools: topAiTools.map((a) => ({ name: a._id, count: a.count })),
            topDownloads,
            topIshtaDevta,
            likedReels,
            blessedPrayers,
            topDevotees,
            mandirStats: mandirConfig || {
                totalBellRings: 0,
                totalShankhPlays: 0,
                totalFlowerOfferings: 0,
                totalAartis: 0
            },
            recentActivity
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
