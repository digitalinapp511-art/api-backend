const UserProgress = require("../models/UserProgress");
const GlobalJaap = require("../models/GlobalJaap");

const getOrCreateProgress = async (userId) => {
    return UserProgress.findOneAndUpdate(
        { user: userId },
        { $setOnInsert: { user: userId } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
};

const getSpiritualLevel = (totalJaap) => {
    if (totalJaap >= 100000) return "परम साधक";
    if (totalJaap >= 11000) return "तपस्वी भक्त";
    if (totalJaap >= 1008) return "नियमित उपासक";
    if (totalJaap >= 108) return "राम नाम साधक";
    return "प्रारंभिक भक्त";
};

exports.getProgress = async (req, res) => {
    try {
        const progress = await getOrCreateProgress(req.user._id);
        return res.status(200).json({ success: true, progress });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.updatePreferences = async (req, res) => {
    try {
        const body = req.body || {};
        const update = {};
        if (body.ishtaDevtaName) update.ishtaDevtaName = String(body.ishtaDevtaName).trim();
        if (body.ishtaDevtaMantra) update.ishtaDevtaMantra = String(body.ishtaDevtaMantra).trim();
        if (typeof body.jaapTarget === "number" && body.jaapTarget > 0) {
            update.jaapTarget = body.jaapTarget;
        }
        if (
            typeof body.gitaBookmarkChapter === "number" &&
            body.gitaBookmarkChapter >= 1 &&
            body.gitaBookmarkChapter <= 18
        ) {
            update.gitaBookmarkChapter = body.gitaBookmarkChapter;
        }

        const progress = await UserProgress.findOneAndUpdate(
            { user: req.user._id },
            { $set: update },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        return res.status(200).json({ success: true, progress });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.syncJaap = async (req, res) => {
    try {
        const body = req.body || {};
        const increment = Math.max(0, Math.min(Number(body.increment) || 0, 11000));
        const todayStr = new Date().toISOString().slice(0, 10);
        const existing = await getOrCreateProgress(req.user._id);

        const isNewDay = existing.jaapLastDate !== todayStr;
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

        if (isNewDay) {
            existing.jaapToday = increment;
            if (existing.jaapLastDate === yesterday) {
                existing.jaapStreak += 1;
            } else if (existing.jaapLastDate) {
                existing.jaapStreak = 1;
            }
            existing.jaapLastDate = todayStr;
        } else {
            existing.jaapToday += increment;
        }

        existing.jaapTotal += increment;
        if (typeof body.jaapTarget === "number" && body.jaapTarget > 0) {
            existing.jaapTarget = body.jaapTarget;
        }
        await existing.save();

        let globalJaap = await GlobalJaap.findOneAndUpdate(
            { key: "ram_naam_mahasankalp" },
            {
                $inc: { totalCount: increment },
                $setOnInsert: {
                    targetCount: 11100000,
                    contributorsCount: 14280
                }
            },
            { new: true, upsert: true }
        );

        return res.status(200).json({
            success: true,
            progress: existing,
            globalJaap
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.getGlobalJaap = async (req, res) => {
    try {
        const globalJaap = await GlobalJaap.findOneAndUpdate(
            { key: "ram_naam_mahasankalp" },
            {
                $setOnInsert: {
                    totalCount: 10482915,
                    targetCount: 11100000,
                    contributorsCount: 14280
                }
            },
            { new: true, upsert: true }
        );
        return res.status(200).json({ success: true, globalJaap });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.syncLekhan = async (req, res) => {
    try {
        const body = req.body || {};
        const countDelta = Math.max(0, Math.min(Number(body.countDelta) || 0, 5000));
        const pagesDelta = Math.max(0, Math.min(Number(body.pagesDelta) || 0, 50));

        const progress = await UserProgress.findOneAndUpdate(
            { user: req.user._id },
            { $inc: { likhitTotal: countDelta, likhitPages: pagesDelta } },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        return res.status(200).json({
            success: true,
            likhitTotal: progress.likhitTotal,
            likhitPages: progress.likhitPages
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.toggleSankalpTask = async (req, res) => {
    try {
        const { taskId, points = 20 } = req.body || {};
        if (!taskId) {
            return res.status(400).json({ success: false, message: "taskId is required" });
        }
        const safePoints = Math.max(0, Math.min(Number(points) || 0, 100));
        const todayStr = new Date().toISOString().slice(0, 10);
        const progress = await getOrCreateProgress(req.user._id);

        if (progress.sankalpDate !== todayStr) {
            progress.sankalpDate = todayStr;
            progress.sankalpDone = [];
        }

        const idx = progress.sankalpDone.indexOf(taskId);
        let completed;
        if (idx >= 0) {
            progress.sankalpDone.splice(idx, 1);
            progress.punyaPoints = Math.max(0, progress.punyaPoints - safePoints);
            completed = false;
        } else {
            progress.sankalpDone.push(taskId);
            progress.punyaPoints += safePoints;
            completed = true;
        }
        await progress.save();

        return res.status(200).json({
            success: true,
            taskId,
            completed,
            sankalpDone: progress.sankalpDone,
            punyaPoints: progress.punyaPoints
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.getCertificate = async (req, res) => {
    try {
        const progress = await getOrCreateProgress(req.user._id);
        return res.status(200).json({
            success: true,
            certificate: {
                devoteeName: req.user.name,
                totalJaap: progress.jaapTotal,
                completedMalas: Math.floor(progress.jaapTotal / 108),
                streakDays: progress.jaapStreak,
                spiritualLevel: getSpiritualLevel(progress.jaapTotal),
                punyaPoints: progress.punyaPoints,
                issuedAt: new Date().toISOString()
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.toggleFavorite = async (req, res) => {
    try {
        const { itemId } = req.body || {};
        if (!itemId) {
            return res.status(400).json({ success: false, message: "itemId is required" });
        }
        const progress = await getOrCreateProgress(req.user._id);
        const idx = progress.favorites.indexOf(itemId);
        let isFavorite;
        if (idx >= 0) {
            progress.favorites.splice(idx, 1);
            isFavorite = false;
        } else {
            progress.favorites.push(itemId);
            isFavorite = true;
        }
        await progress.save();
        return res.status(200).json({
            success: true,
            itemId,
            isFavorite,
            favorites: progress.favorites
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.saveDownload = async (req, res) => {
    try {
        const { itemId, title, subtitle, type, imageUrl, audioUrl } = req.body || {};
        if (!itemId || !title) {
            return res.status(400).json({ success: false, message: "itemId and title are required" });
        }
        const progress = await getOrCreateProgress(req.user._id);
        progress.downloads = progress.downloads.filter((d) => d.itemId !== itemId);
        progress.downloads.unshift({
            itemId,
            title,
            subtitle,
            type,
            imageUrl,
            audioUrl,
            downloadedAt: new Date()
        });
        await progress.save();
        return res.status(201).json({ success: true, downloads: progress.downloads });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.removeDownload = async (req, res) => {
    try {
        const progress = await getOrCreateProgress(req.user._id);
        progress.downloads = progress.downloads.filter((d) => d.itemId !== req.params.itemId);
        await progress.save();
        return res.status(200).json({ success: true, downloads: progress.downloads });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
