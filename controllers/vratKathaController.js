const VratKatha = require("../models/VratKatha");

exports.getAllVratKathas = async (req, res) => {
    try {
        const items = await VratKatha.find({ isActive: true }).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, count: items.length, vratKathas: items });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.getVratKathaById = async (req, res) => {
    try {
        const idOrSlug = req.params.id;
        const item = idOrSlug.match(/^[0-9a-fA-F]{24}$/)
            ? await VratKatha.findById(idOrSlug)
            : await VratKatha.findOne({ slug: idOrSlug.toLowerCase() });

        if (!item) {
            return res.status(404).json({ success: false, message: "Vrat katha not found" });
        }
        return res.status(200).json({ success: true, vratKatha: item });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.createVratKatha = async (req, res) => {
    try {
        const { slug, title, day, imageUrl, katha, vidhi, samagri } = req.body || {};
        if (!slug || !title || !day || !katha) {
            return res.status(400).json({
                success: false,
                message: "slug, title, day, and katha are required"
            });
        }
        const created = await VratKatha.create({ slug, title, day, imageUrl, katha, vidhi, samagri });
        return res.status(201).json({ success: true, vratKatha: created });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ success: false, message: "Vrat katha slug already exists" });
        }
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateVratKatha = async (req, res) => {
    try {
        const updated = await VratKatha.findByIdAndUpdate(
            req.params.id,
            req.body || {},
            { new: true, runValidators: true }
        );
        if (!updated) {
            return res.status(404).json({ success: false, message: "Vrat katha not found" });
        }
        return res.status(200).json({ success: true, vratKatha: updated });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteVratKatha = async (req, res) => {
    try {
        const deleted = await VratKatha.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Vrat katha not found" });
        }
        return res.status(200).json({ success: true, message: "Vrat katha deleted" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
