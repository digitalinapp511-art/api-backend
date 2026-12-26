const DigitalMandir = require("../models/DigitalMandir");

const DEFAULT_DEITIES = [
    { name: "Shiva", emoji: "🔱", imageUrl: "assets/images/home_cat_shiva.jpg", title: "भगवान श्री शिव शंकर 🔱", mantra: "ॐ नमः शिवाय", order: 1, isActive: true },
    { name: "Krishna", emoji: "🦚", imageUrl: "assets/images/home_cat_krishna.jpg", title: "भगवान श्री कृष्ण 🦚", mantra: "ॐ नमो भगवते वासुदेवाय", order: 2, isActive: true },
    { name: "Ram", emoji: "🏹", imageUrl: "assets/images/home_cat_ram.jpg", title: "भगवान श्री राम 🏹", mantra: "श्री राम जय राम जय जय राम", order: 3, isActive: true },
    { name: "Hanuman", emoji: "🚩", imageUrl: "assets/images/home_cat_hanuman.jpg", title: "श्री हनुमान जी 🚩", mantra: "ॐ हं हनुमते नमः", order: 4, isActive: true },
    { name: "Ganesha", emoji: "🐘", imageUrl: "assets/images/home_cat_ganesha.jpg", title: "भगवान श्री गणेश 🐘", mantra: "ॐ गं गणपतये नमः", order: 5, isActive: true },
    { name: "Durga", emoji: "🌺", imageUrl: "assets/images/home_cat_durga.jpg", title: "माँ दुर्गा 🌺", mantra: "ॐ ऐं ह्रीं क्लीं चामुण्डायै विच्चे", order: 6, isActive: true }
];

const DEFAULT_FLOWERS = [
    { label: "गुलाब", emoji: "🌹", isEnabled: true },
    { label: "गेंदा", emoji: "🌼", isEnabled: true },
    { label: "कमल", emoji: "🪷", isEnabled: true }
];

const getOrCreateMandir = async () => {
    let mandir = await DigitalMandir.findOne({ key: "main_mandir" });
    if (!mandir) {
        mandir = await DigitalMandir.create({
            key: "main_mandir",
            deities: DEFAULT_DEITIES,
            flowers: DEFAULT_FLOWERS
        });
    }
    return mandir;
};

// Public: Get full Digital Mandir config (sorted deities + enabled flowers)
exports.getMandirConfig = async (req, res) => {
    try {
        const mandir = await getOrCreateMandir();
        const includeAll = req.query.all === "true";
        const obj = mandir.toObject();
        const deities = (obj.deities || [])
            .filter((d) => includeAll || d.isActive !== false)
            .sort((a, b) => (a.order || 0) - (b.order || 0));
        const flowers = (obj.flowers || []).filter((f) => includeAll || f.isEnabled !== false);

        return res.status(200).json({
            success: true,
            mandir: {
                ...obj,
                deities,
                flowers
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Update Digital Mandir toggles, audio URLs, defaults & flower options
exports.updateMandirSettings = async (req, res) => {
    try {
        const body = req.body || {};
        const mandir = await getOrCreateMandir();

        if (body.headerTitle !== undefined) mandir.headerTitle = String(body.headerTitle).trim();
        if (typeof body.bellEnabled === "boolean") mandir.bellEnabled = body.bellEnabled;
        if (typeof body.shankhEnabled === "boolean") mandir.shankhEnabled = body.shankhEnabled;
        if (typeof body.flowerShowerEnabled === "boolean") mandir.flowerShowerEnabled = body.flowerShowerEnabled;
        if (typeof body.pujaThaliEnabled === "boolean") mandir.pujaThaliEnabled = body.pujaThaliEnabled;
        if (typeof body.aartiEnabled === "boolean") mandir.aartiEnabled = body.aartiEnabled;
        if (typeof body.defaultDiya === "boolean") mandir.defaultDiya = body.defaultDiya;
        if (typeof body.defaultAgarbatti === "boolean") mandir.defaultAgarbatti = body.defaultAgarbatti;
        if (body.defaultFlower !== undefined) mandir.defaultFlower = String(body.defaultFlower).trim() || "🌹";
        if (body.bellAudioUrl !== undefined) mandir.bellAudioUrl = String(body.bellAudioUrl).trim();
        if (body.shankhAudioUrl !== undefined) mandir.shankhAudioUrl = String(body.shankhAudioUrl).trim();
        if (body.aartiAudioUrl !== undefined) mandir.aartiAudioUrl = String(body.aartiAudioUrl).trim();

        if (Array.isArray(body.flowers)) {
            mandir.flowers = body.flowers
                .map((f) => ({
                    label: String(f?.label || "").trim(),
                    emoji: String(f?.emoji || "🌸").trim(),
                    isEnabled: f?.isEnabled !== false
                }))
                .filter((f) => f.label && f.emoji);
        }

        await mandir.save();
        return res.status(200).json({
            success: true,
            message: "Digital Mandir settings updated",
            mandir
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Add new Deity to Digital Mandir
exports.addDeity = async (req, res) => {
    try {
        const body = req.body || {};
        const name = String(body.name || "").trim();
        const title = String(body.title || "").trim();
        if (!name || !title) {
            return res.status(400).json({
                success: false,
                message: "name and title are required"
            });
        }

        const mandir = await getOrCreateMandir();
        mandir.deities.push({
            name,
            title,
            emoji: String(body.emoji || "🕉️").trim(),
            imageUrl: String(body.imageUrl || "").trim(),
            mantra: String(body.mantra || "").trim(),
            aartiAudioUrl: String(body.aartiAudioUrl || "").trim(),
            bellAudioUrl: String(body.bellAudioUrl || "").trim(),
            order: Number(body.order) || mandir.deities.length + 1,
            isActive: body.isActive !== false
        });
        await mandir.save();

        return res.status(201).json({
            success: true,
            message: "Deity added to Digital Mandir",
            mandir
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Update Deity
exports.updateDeity = async (req, res) => {
    try {
        const body = req.body || {};
        const mandir = await getOrCreateMandir();
        const deity = mandir.deities.id(req.params.deityId);
        if (!deity) {
            return res.status(404).json({ success: false, message: "Deity not found" });
        }

        if (body.name !== undefined && String(body.name).trim()) deity.name = String(body.name).trim();
        if (body.title !== undefined && String(body.title).trim()) deity.title = String(body.title).trim();
        if (body.emoji !== undefined) deity.emoji = String(body.emoji).trim() || "🕉️";
        if (body.imageUrl !== undefined) deity.imageUrl = String(body.imageUrl).trim();
        if (body.mantra !== undefined) deity.mantra = String(body.mantra).trim();
        if (body.aartiAudioUrl !== undefined) deity.aartiAudioUrl = String(body.aartiAudioUrl).trim();
        if (body.bellAudioUrl !== undefined) deity.bellAudioUrl = String(body.bellAudioUrl).trim();
        if (body.order !== undefined) deity.order = Number(body.order) || 0;
        if (typeof body.isActive === "boolean") deity.isActive = body.isActive;

        await mandir.save();
        return res.status(200).json({
            success: true,
            message: "Deity updated",
            mandir
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Delete Deity
exports.deleteDeity = async (req, res) => {
    try {
        const mandir = await getOrCreateMandir();
        const deity = mandir.deities.id(req.params.deityId);
        if (!deity) {
            return res.status(404).json({ success: false, message: "Deity not found" });
        }
        deity.deleteOne();
        await mandir.save();
        return res.status(200).json({
            success: true,
            message: "Deity deleted from Digital Mandir",
            mandir
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Public: Record interactive temple action counters
exports.recordAction = async (req, res) => {
    try {
        const { action } = req.body || {};
        const fieldMap = {
            bell: "totalBellRings",
            shankh: "totalShankhPlays",
            flower: "totalFlowerOfferings",
            aarti: "totalAartis"
        };
        const incField = fieldMap[action];
        if (!incField) {
            return res.status(400).json({
                success: false,
                message: "action must be one of: bell, shankh, flower, aarti"
            });
        }

        const mandir = await getOrCreateMandir();
        const updated = await DigitalMandir.findByIdAndUpdate(
            mandir._id,
            { $inc: { [incField]: 1 } },
            { new: true }
        );

        return res.status(200).json({
            success: true,
            stats: {
                totalBellRings: updated.totalBellRings,
                totalShankhPlays: updated.totalShankhPlays,
                totalFlowerOfferings: updated.totalFlowerOfferings,
                totalAartis: updated.totalAartis
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
