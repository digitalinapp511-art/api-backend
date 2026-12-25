const Temple = require("../models/Temple");

exports.getAllTemples = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.city && req.query.city !== "All" && req.query.city !== "सभी शहर") {
            filter.city = req.query.city;
        }
        const temples = await Temple.find(filter).sort({ order: 1, createdAt: -1 });
        return res.status(200).json({ success: true, count: temples.length, temples });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.getTempleById = async (req, res) => {
    try {
        const temple = await Temple.findById(req.params.id);
        if (!temple) {
            return res.status(404).json({ success: false, message: "Temple not found" });
        }
        return res.status(200).json({ success: true, temple });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.createTemple = async (req, res) => {
    try {
        const { name, city, state, timing, nextAarti, imageUrl, liveUrl, status, order } = req.body || {};
        if (!name || !city || !state || !imageUrl) {
            return res.status(400).json({
                success: false,
                message: "name, city, state, and imageUrl are required"
            });
        }
        const temple = await Temple.create({
            name,
            city,
            state,
            timing,
            nextAarti,
            imageUrl,
            liveUrl,
            status,
            order
        });
        return res.status(201).json({ success: true, temple });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateTemple = async (req, res) => {
    try {
        const temple = await Temple.findByIdAndUpdate(
            req.params.id,
            req.body || {},
            { new: true, runValidators: true }
        );
        if (!temple) {
            return res.status(404).json({ success: false, message: "Temple not found" });
        }
        return res.status(200).json({ success: true, temple });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteTemple = async (req, res) => {
    try {
        const temple = await Temple.findByIdAndDelete(req.params.id);
        if (!temple) {
            return res.status(404).json({ success: false, message: "Temple not found" });
        }
        return res.status(200).json({ success: true, message: "Temple deleted" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
