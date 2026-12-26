const StatusReel = require("../models/StatusReel");

exports.getAllStatusReels = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.deity && req.query.deity !== "All") {
            filter.deity = req.query.deity;
        }
        const reels = await StatusReel.find(filter).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, count: reels.length, reels });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.createStatusReel = async (req, res) => {
    try {
        const { title, quote, deity, imageUrl = "", videoUrl = "", audioUrl = "" } = req.body || {};
        if (!title || !quote || (!imageUrl && !videoUrl)) {
            return res.status(400).json({
                success: false,
                message: "title, quote, and either videoUrl or imageUrl are required"
            });
        }
        const reel = await StatusReel.create({ title, quote, deity, imageUrl, videoUrl, audioUrl });
        return res.status(201).json({ success: true, reel });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.toggleLikeReel = async (req, res) => {
    try {
        const reel = await StatusReel.findById(req.params.id);
        if (!reel) {
            return res.status(404).json({ success: false, message: "Status reel not found" });
        }

        const userId = req.user._id.toString();
        const existingIndex = reel.likedBy.findIndex((id) => id.toString() === userId);
        let liked;
        if (existingIndex >= 0) {
            reel.likedBy.splice(existingIndex, 1);
            reel.likesCount = Math.max(0, reel.likesCount - 1);
            liked = false;
        } else {
            reel.likedBy.push(req.user._id);
            reel.likesCount += 1;
            liked = true;
        }

        await reel.save();
        return res.status(200).json({
            success: true,
            liked,
            likesCount: reel.likesCount
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteStatusReel = async (req, res) => {
    try {
        const reel = await StatusReel.findByIdAndDelete(req.params.id);
        if (!reel) {
            return res.status(404).json({ success: false, message: "Status reel not found" });
        }
        return res.status(200).json({ success: true, message: "Status reel deleted" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
