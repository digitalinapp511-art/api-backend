const PosterTemplate = require("../models/PosterTemplate");

exports.getAllPosters = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.category && req.query.category !== "All") {
            filter.category = req.query.category;
        }
        const posters = await PosterTemplate.find(filter).sort({ order: 1, createdAt: -1 });
        return res.status(200).json({ success: true, count: posters.length, posters });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.createPoster = async (req, res) => {
    try {
        const { title, quote, category, imageUrl, frameStyle, order } = req.body || {};
        if (!title || !quote || !imageUrl) {
            return res.status(400).json({
                success: false,
                message: "title, quote, and imageUrl are required"
            });
        }
        const poster = await PosterTemplate.create({
            title,
            quote,
            category,
            imageUrl,
            frameStyle,
            order
        });
        return res.status(201).json({ success: true, poster });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.updatePoster = async (req, res) => {
    try {
        const poster = await PosterTemplate.findByIdAndUpdate(
            req.params.id,
            req.body || {},
            { new: true, runValidators: true }
        );
        if (!poster) {
            return res.status(404).json({ success: false, message: "Poster template not found" });
        }
        return res.status(200).json({ success: true, poster });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.deletePoster = async (req, res) => {
    try {
        const poster = await PosterTemplate.findByIdAndDelete(req.params.id);
        if (!poster) {
            return res.status(404).json({ success: false, message: "Poster template not found" });
        }
        return res.status(200).json({ success: true, message: "Poster template deleted" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
