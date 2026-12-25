const BalSanskarItem = require("../models/BalSanskarItem");

exports.getAllItems = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.type === "shloka" || req.query.type === "story") {
            filter.type = req.query.type;
        }
        const items = await BalSanskarItem.find(filter).sort({ order: 1, createdAt: -1 });
        return res.status(200).json({ success: true, count: items.length, items });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.createItem = async (req, res) => {
    try {
        const { type, title, sanskrit, meaning, text, moral, imageUrl, order } = req.body || {};
        if (!type || !title) {
            return res.status(400).json({
                success: false,
                message: "type ('shloka' or 'story') and title are required"
            });
        }
        const item = await BalSanskarItem.create({
            type,
            title,
            sanskrit,
            meaning,
            text,
            moral,
            imageUrl,
            order
        });
        return res.status(201).json({ success: true, item });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteItem = async (req, res) => {
    try {
        const deleted = await BalSanskarItem.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Bal sanskar item not found" });
        }
        return res.status(200).json({ success: true, message: "Item deleted" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
