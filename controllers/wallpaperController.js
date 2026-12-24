
const mongoose = require("mongoose");
const Wallpaper = require("../models/Wallpaper");
const Category = require("../models/Category");
const cloudinary = require("../config/cloudinary");

// Cloudinary Upload Function
const uploadToCloudinary = (buffer) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "DivineBhakti/Wallpapers",
                resource_type: "image"
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve(result);
            }
        );

        stream.end(buffer);
    });
};

// Resolve Category ID or Category Name
const resolveCategory = async (categoryInput) => {
    if (!categoryInput || String(categoryInput).trim() === "") {
        return {
            category: null,
            categoryName: ""
        };
    }

    const raw = String(categoryInput).trim();

    // Find Category using MongoDB ID
    if (mongoose.isValidObjectId(raw)) {
        const found = await Category.findById(raw).select("_id title");

        if (!found) {
            return { error: "Selected category not found" };
        }

        return {
            category: found._id,
            categoryName: found.title
        };
    }

    // Find Category using exact title
    const byTitle = await Category.findOne({
        title: {
            $regex: `^${raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
            $options: "i"
        }
    }).select("_id title");

    if (byTitle) {
        return {
            category: byTitle._id,
            categoryName: byTitle.title
        };
    }

    return {
        error: "Selected category not found"
    };
};

// ADD WALLPAPER (ADMIN)
exports.addWallpaper = async (req, res) => {
    try {
        const { title } = req.body;

        const categoryInput =
            req.body.category ||
            req.body.categoryId ||
            req.body.categoryName;

        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Wallpaper title is required"
            });
        }

        const catResult = await resolveCategory(categoryInput);

        if (catResult.error) {
            return res.status(400).json({
                success: false,
                message: catResult.error
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Wallpaper image is required"
            });
        }

        const uploadedImage = await uploadToCloudinary(
            req.file.buffer
        );

        const created = await Wallpaper.create({
            title: title.trim(),
            category: catResult.category,
            categoryName: catResult.categoryName,
            image: {
                url: uploadedImage.secure_url,
                public_id: uploadedImage.public_id
            }
        });

        const wallpaper = await Wallpaper.findById(created._id)
            .populate("category", "title image");

        res.status(201).json({
            success: true,
            message: "Wallpaper uploaded successfully",
            wallpaper
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET ALL WALLPAPERS (PUBLIC)
exports.getAllWallpapers = async (req, res) => {
    try {
        const filter = {};

        const queryCat =
            req.query.category ||
            req.query.categoryId;

        if (
            queryCat &&
            String(queryCat).trim() !== "" &&
            String(queryCat).toLowerCase() !== "all"
        ) {
            const raw = String(queryCat).trim();

            if (mongoose.isValidObjectId(raw)) {
                filter.category = raw;
            } else {
                filter.categoryName = {
                    $regex: `^${raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                    $options: "i"
                };
            }
        }

        const wallpapers = await Wallpaper.find(filter)
            .populate("category", "title image")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            total: wallpapers.length,
            wallpapers
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET SINGLE WALLPAPER (PUBLIC)
exports.getWallpaperById = async (req, res) => {
    try {
        const wallpaper = await Wallpaper.findById(req.params.id)
            .populate("category", "title image");

        if (!wallpaper) {
            return res.status(404).json({
                success: false,
                message: "Wallpaper not found"
            });
        }

        res.status(200).json({
            success: true,
            wallpaper
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// UPDATE WALLPAPER (ADMIN)
exports.updateWallpaper = async (req, res) => {
    try {
        const { title } = req.body;

        const categoryInput =
            req.body.category !== undefined
                ? req.body.category
                : req.body.categoryId !== undefined
                    ? req.body.categoryId
                    : req.body.categoryName;

        const wallpaper = await Wallpaper.findById(req.params.id);

        if (!wallpaper) {
            return res.status(404).json({
                success: false,
                message: "Wallpaper not found"
            });
        }

        if (title !== undefined) {
            if (typeof title !== "string" || !title.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Wallpaper title cannot be empty"
                });
            }

            wallpaper.title = title.trim();
        }

        if (categoryInput !== undefined) {
            const catResult = await resolveCategory(categoryInput);

            if (catResult.error) {
                return res.status(400).json({
                    success: false,
                    message: catResult.error
                });
            }

            wallpaper.category = catResult.category;
            wallpaper.categoryName = catResult.categoryName;
        }

        if (req.file) {
            const uploadedImage = await uploadToCloudinary(
                req.file.buffer
            );

            await cloudinary.uploader.destroy(
                wallpaper.image.public_id
            );

            wallpaper.image = {
                url: uploadedImage.secure_url,
                public_id: uploadedImage.public_id
            };
        }

        await wallpaper.save();

        const updatedWallpaper = await Wallpaper.findById(
            wallpaper._id
        ).populate("category", "title image");

        res.status(200).json({
            success: true,
            message: "Wallpaper updated successfully",
            wallpaper: updatedWallpaper
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// DELETE WALLPAPER (ADMIN)
exports.deleteWallpaper = async (req, res) => {
    try {
        const wallpaper = await Wallpaper.findById(req.params.id);

        if (!wallpaper) {
            return res.status(404).json({
                success: false,
                message: "Wallpaper not found"
            });
        }

        await cloudinary.uploader.destroy(
            wallpaper.image.public_id
        );

        await wallpaper.deleteOne();

        res.status(200).json({
            success: true,
            message: "Wallpaper deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
